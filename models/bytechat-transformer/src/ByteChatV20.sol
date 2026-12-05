// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

/// @title ByteChatV20 - 2-layer INT8 transformer with dynamic shift normalization (D=40)
/// @notice D40, L2, H2/HD20, FF80, ctx96, vocab 384.
///         60160 INT8 weights + 944 INT32 biases (3776 bytes) = 63936 byte payload.
///         Three 21312-byte STOP-prefixed data-contract chunks.
///
///         Token IDs: EOS=0, BOS=1, SEP=2, UNK=3, eligible=4..383.
///         History: [BOS] Q [SEP] A, transported as LE uint16 pairs.
///
///         Header: 0..3: "BC20"; 4: version 1; 5: D=40; 6: L=2; 7: H=2;
///         8: FF=80; 9: CTX=96; 10..11: VOCAB=384 LE; 12..13: VOCAB=384 LE;
///         14: P_LEN=96; 15..63: reserved=0.

contract ByteChatV20 {

    uint256 internal constant D       = 40;
    uint256 internal constant HEADS   = 2;
    uint256 internal constant HD      = 20;
    uint256 internal constant FF_DIM  = 80;
    uint256 internal constant VOCAB   = 384;
    uint256 internal constant P_LEN   = 96;
    uint256 public  constant MAX_HISTORY = 96;

    uint256 internal constant ID_EOS  = 0;
    uint256 internal constant ID_BOS  = 1;
    uint256 internal constant ID_SEP  = 2;
    uint256 internal constant ID_UNK  = 3;

    // Payload layout (header stripped)
    uint256 internal constant OFF_E        = 0;
    uint256 internal constant OFF_P        = 15360;
    uint256 internal constant OFF_L0_Wq    = 19200;
    uint256 internal constant OFF_L0_Wk    = 20800;
    uint256 internal constant OFF_L0_Wv    = 22400;
    uint256 internal constant OFF_L0_Wo    = 24000;
    uint256 internal constant OFF_L0_Wup   = 25600;
    uint256 internal constant OFF_L0_Wdown = 28800;
    uint256 internal constant OFF_L1_Wq    = 32000;
    uint256 internal constant OFF_L1_Wk    = 33600;
    uint256 internal constant OFF_L1_Wv    = 35200;
    uint256 internal constant OFF_L1_Wo    = 36800;
    uint256 internal constant OFF_L1_Wup   = 38400;
    uint256 internal constant OFF_L1_Wdown = 41600;
    uint256 internal constant OFF_Whead    = 44800;

    uint256 internal constant OFF_L0_Bq    = 60160;
    uint256 internal constant OFF_L0_Bk    = 60320;
    uint256 internal constant OFF_L0_Bv    = 60480;
    uint256 internal constant OFF_L0_Bo    = 60640;
    uint256 internal constant OFF_L0_Bup   = 60800;
    uint256 internal constant OFF_L0_Bdown = 61120;
    uint256 internal constant OFF_L1_Bq    = 61280;
    uint256 internal constant OFF_L1_Bk    = 61440;
    uint256 internal constant OFF_L1_Bv    = 61600;
    uint256 internal constant OFF_L1_Bo    = 61760;
    uint256 internal constant OFF_L1_Bup   = 61920;
    uint256 internal constant OFF_L1_Bdown = 62240;
    uint256 internal constant OFF_Bhead    = 62400;

    uint256 internal constant PAYLOAD_SIZE = 63936;
    uint256 internal constant CHUNK_SIZE   = 21312;
    uint256 internal constant RUNTIME_SIZE = 21313;

    uint8 public constant REASON_EOS     = 0;
    uint8 public constant REASON_CONTEXT = 1;
    uint8 public constant REASON_MAX     = 2;

    // Scratch memory layout offsets (from scratch base).
    // Each element is a 256-bit (32-byte) EVM word.
    // K_BASE: 96 pos * 40 dims * 32 bytes = 122880
    uint256 internal constant SCR_K_BASE  = 0;
    uint256 internal constant SCR_V_BASE  = 122880;
    uint256 internal constant SCR_X_ALL   = 245760;
    uint256 internal constant SCR_ACC     = 368640;
    uint256 internal constant SCR_Q       = 369920;
    uint256 internal constant SCR_Z       = 371200;
    uint256 internal constant SCR_RR      = 372480;
    uint256 internal constant SCR_HFF     = 373760;
    uint256 internal constant SCR_XFIN    = 376320;
    uint256 internal constant SCR_SCORES  = 377600;
    uint256 internal constant SCR_AVALS   = 380672;
    uint256 internal constant SCR_TOTAL   = 383744;

    address public immutable chunk0;
    address public immutable chunk1;
    address public immutable chunk2;
    bytes32 public immutable chunk0Hash;
    bytes32 public immutable chunk1Hash;
    bytes32 public immutable chunk2Hash;

    constructor(
        address _chunk0,
        address _chunk1,
        address _chunk2,
        bytes32 _hash0,
        bytes32 _hash1,
        bytes32 _hash2,
        bytes memory header
    ) {
        _validateHeader(header);
        _validateChunk(_chunk0, _hash0, RUNTIME_SIZE, RUNTIME_SIZE);
        _validateChunk(_chunk1, _hash1, RUNTIME_SIZE, RUNTIME_SIZE);
        _validateChunk(_chunk2, _hash2, PAYLOAD_SIZE - 2 * CHUNK_SIZE + 1, RUNTIME_SIZE);

        chunk0 = _chunk0;
        chunk1 = _chunk1;
        chunk2 = _chunk2;
        chunk0Hash = _hash0;
        chunk1Hash = _hash1;
        chunk2Hash = _hash2;
    }

    function _validateHeader(bytes memory header) private pure {
        require(header.length == 64, "header must be 64 bytes");
        require(header[0] == 0x42 && header[1] == 0x43 &&
                header[2] == 0x32 && header[3] == 0x30, "bad magic");
        require(uint8(header[4]) == 1, "bad version");
        require(uint8(header[5]) == 40, "bad D");
        require(uint8(header[6]) == 2, "bad L");
        require(uint8(header[7]) == 2, "bad H");
        require(uint8(header[8]) == 80, "bad FF");
        require(uint8(header[9]) == 96, "bad CTX");
        uint256 cap = uint256(uint8(header[10])) | (uint256(uint8(header[11])) << 8);
        require(cap == 384, "bad vocab capacity");
        uint256 act = uint256(uint8(header[12])) | (uint256(uint8(header[13])) << 8);
        require(act == 384, "bad vocab actual");
        require(uint8(header[14]) == 96, "bad P_LEN");
        for (uint256 i = 15; i < 64; i++) {
            require(header[i] == 0, "reserved nonzero");
        }
    }

    function _validateChunk(address chunk, bytes32 expectedHash, uint256 minSize, uint256 maxSize) private view {
        uint256 sz;
        assembly { sz := extcodesize(chunk) }
        require(sz >= minSize, "chunk too small");
        require(sz <= maxSize, "chunk too large");
        bytes32 h;
        assembly { h := extcodehash(chunk) }
        require(h == expectedHash, "chunk hash mismatch");
        bytes memory prefix = new bytes(1);
        assembly { extcodecopy(chunk, add(prefix, 0x20), 0, 1) }
        require(uint8(prefix[0]) == 0x00, "chunk missing STOP");
    }

    function _validateHistory(bytes calldata history)
        internal pure returns (uint256 count)
    {
        uint256 n = history.length;
        require(n > 0 && n % 2 == 0, "empty or odd bytes");
        count = n / 2;
        require(count <= MAX_HISTORY, "history too long");

        uint256 firstTok = _readUint16LE(history, 0);
        require(firstTok == ID_BOS, "must start with BOS");

        bool foundSep = false;
        for (uint256 i = 1; i < count; i++) {
            uint256 tok = _readUint16LE(history, i * 2);
            require(tok < VOCAB, "token out of range");
            require(tok != ID_EOS, "EOS in history");
            require(tok != ID_BOS, "duplicate BOS");
            if (tok == ID_SEP) {
                require(!foundSep, "duplicate SEP");
                foundSep = true;
            }
        }
        require(foundSep, "missing SEP");
    }

    function _readUint16LE(bytes calldata data, uint256 byteOff)
        internal pure returns (uint256)
    {
        return uint256(uint8(data[byteOff])) | (uint256(uint8(data[byteOff + 1])) << 8);
    }

    function nextToken(bytes calldata history)
        external view returns (uint16 token, int32 winningLogit)
    {
        uint256 count = _validateHistory(history);
        bytes memory payload = _loadPayload();
        uint256[] memory ids = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            ids[i] = _readUint16LE(history, i * 2);
        }
        uint256 scratch = _allocScratch();
        (uint256 tok, int256 logit) = _fullForward(payload, ids, count, scratch);
        token = uint16(tok);
        winningLogit = int32(logit);
    }

    function chat(bytes calldata history, uint256 maxNewTokens)
        external view returns (bytes memory replyTokens, uint8 reason)
    {
        uint256 count = _validateHistory(history);
        require(maxNewTokens <= 48, "maxNewTokens too large");
        if (count >= MAX_HISTORY) return (new bytes(0), REASON_CONTEXT);
        if (maxNewTokens == 0) return (new bytes(0), REASON_MAX);

        bytes memory payload = _loadPayload();
        uint256[] memory ids = new uint256[](MAX_HISTORY);
        for (uint256 i = 0; i < count; i++) {
            ids[i] = _readUint16LE(history, i * 2);
        }

        uint256 scratch = _allocScratch();
        uint256[12] memory lo0 = _layerOffsets0();
        uint256[12] memory lo1 = _layerOffsets1();

        bytes memory out = new bytes(maxNewTokens * 2);
        uint256 generated = 0;
        uint256 currentLen = count;

        for (uint256 step = 0; step < maxNewTokens; step++) {
            if (currentLen >= MAX_HISTORY) {
                reason = REASON_CONTEXT;
                assembly { mstore(out, mul(generated, 2)) }
                return (out, reason);
            }
            (uint256 tok, ) = _fullForwardWithOffsets(payload, ids, currentLen, scratch, lo0, lo1);
            if (tok == ID_EOS) {
                reason = REASON_EOS;
                assembly { mstore(out, mul(generated, 2)) }
                return (out, reason);
            }
            out[generated * 2]     = bytes1(uint8(tok & 0xFF));
            out[generated * 2 + 1] = bytes1(uint8(tok >> 8));
            ids[currentLen] = tok;
            generated++;
            currentLen++;
        }

        reason = REASON_MAX;
        assembly { mstore(out, mul(generated, 2)) }
        return (out, reason);
    }

    function _loadPayload() internal view returns (bytes memory payload) {
        payload = new bytes(PAYLOAD_SIZE);
        address c0 = chunk0;
        address c1 = chunk1;
        address c2 = chunk2;
        assembly {
            let dst := add(payload, 0x20)
            extcodecopy(c0, dst, 1, CHUNK_SIZE)
            extcodecopy(c1, add(dst, CHUNK_SIZE), 1, CHUNK_SIZE)
            extcodecopy(c2, add(dst, mul(2, CHUNK_SIZE)), 1, sub(PAYLOAD_SIZE, mul(2, CHUNK_SIZE)))
        }
    }

    // --- 2-layer forward pass ---
    // Layer offsets packed as uint256[12]: wq,wk,wv,wo,wup,wdown,bq,bk,bv,bo,bup,bdown

    function _allocScratch() internal pure returns (uint256 scratch) {
        assembly {
            scratch := mload(0x40)
            mstore(0x40, add(scratch, SCR_TOTAL))
        }
    }

    function _layerOffsets0() internal pure returns (uint256[12] memory o) {
        o[0]=OFF_L0_Wq; o[1]=OFF_L0_Wk; o[2]=OFF_L0_Wv; o[3]=OFF_L0_Wo;
        o[4]=OFF_L0_Wup; o[5]=OFF_L0_Wdown;
        o[6]=OFF_L0_Bq; o[7]=OFF_L0_Bk; o[8]=OFF_L0_Bv; o[9]=OFF_L0_Bo;
        o[10]=OFF_L0_Bup; o[11]=OFF_L0_Bdown;
    }

    function _layerOffsets1() internal pure returns (uint256[12] memory o) {
        o[0]=OFF_L1_Wq; o[1]=OFF_L1_Wk; o[2]=OFF_L1_Wv; o[3]=OFF_L1_Wo;
        o[4]=OFF_L1_Wup; o[5]=OFF_L1_Wdown;
        o[6]=OFF_L1_Bq; o[7]=OFF_L1_Bk; o[8]=OFF_L1_Bv; o[9]=OFF_L1_Bo;
        o[10]=OFF_L1_Bup; o[11]=OFF_L1_Bdown;
    }

    function _fullForward(bytes memory payload_, uint256[] memory ids, uint256 n, uint256 scratch)
        internal pure returns (uint256 token, int256 winningLogit)
    {
        uint256[12] memory lo0 = _layerOffsets0();
        uint256[12] memory lo1 = _layerOffsets1();
        return _fullForwardWithOffsets(payload_, ids, n, scratch, lo0, lo1);
    }

    function _fullForwardWithOffsets(
        bytes memory payload_, uint256[] memory ids, uint256 n, uint256 scratch,
        uint256[12] memory lo0, uint256[12] memory lo1
    ) internal pure returns (uint256 token, int256 winningLogit) {
        _embedAll(payload_, ids, n, scratch);
        _copyVec(scratch, n, true);
        _computeKV(payload_, n, scratch, lo0);
        _processPosition(payload_, n, scratch, lo0, n - 1);
        _copyVec(scratch, n, false);
        _restoreVec(scratch, n, true);
        _computeKV(payload_, n, scratch, lo1);
        _restoreVec(scratch, n, false);
        _processPosition(payload_, n, scratch, lo1, n - 1);
        (token, winningLogit) = _headProjection(payload_, n, scratch);
    }

    /// @dev Copy X_ALL[n-1] to SCORES (toScores=true) or to AVALS (toScores=false)
    function _copyVec(uint256 scratch, uint256 n, bool toScores) internal pure {
        assembly {
            let src := add(add(scratch, SCR_X_ALL), mul(sub(n, 1), 1280)) // 40 * 32 = 1280 per pos
            let dst
            switch toScores
            case 1 { dst := add(scratch, SCR_SCORES) }
            default { dst := add(scratch, SCR_AVALS) }
            for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                mstore(dst, mload(src))
                src := add(src, 32)
                dst := add(dst, 32)
            }
        }
    }

    /// @dev Restore from SCORES (fromScores=true) or AVALS (false) back to X_ALL[n-1]
    function _restoreVec(uint256 scratch, uint256 n, bool fromScores) internal pure {
        assembly {
            let src
            switch fromScores
            case 1 { src := add(scratch, SCR_SCORES) }
            default { src := add(scratch, SCR_AVALS) }
            let dst := add(add(scratch, SCR_X_ALL), mul(sub(n, 1), 1280))
            for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                mstore(dst, mload(src))
                src := add(src, 32)
                dst := add(dst, 32)
            }
        }
    }

    function _embedAll(bytes memory payload_, uint256[] memory ids, uint256 n, uint256 scratch)
        internal pure
    {
        assembly {
            let pBase := add(payload_, 0x20)
            let idsBase := add(ids, 0x20)
            let xAll := add(scratch, SCR_X_ALL)

            for { let i := 0 } lt(i, n) { i := add(i, 1) } {
                let tokId := mload(add(idsBase, mul(i, 32)))
                let eBase := add(pBase, mul(tokId, 40))
                let eWord0 := mload(eBase)
                let eWord1 := mload(add(eBase, 32))
                let pOff := add(pBase, add(15360, mul(i, 40)))
                let pWord0 := mload(pOff)
                let pWord1 := mload(add(pOff, 32))
                let dst := add(xAll, mul(i, 1280))
                // First 32 dims
                for { let c := 0 } lt(c, 32) { c := add(c, 1) } {
                    let s := add(signextend(0, byte(c, eWord0)), signextend(0, byte(c, pWord0)))
                    if slt(s, sub(0, 127)) { s := sub(0, 127) }
                    if sgt(s, 127) { s := 127 }
                    mstore(dst, s)
                    dst := add(dst, 32)
                }
                // Last 8 dims
                for { let c := 0 } lt(c, 8) { c := add(c, 1) } {
                    let s := add(signextend(0, byte(c, eWord1)), signextend(0, byte(c, pWord1)))
                    if slt(s, sub(0, 127)) { s := sub(0, 127) }
                    if sgt(s, 127) { s := 127 }
                    mstore(dst, s)
                    dst := add(dst, 32)
                }
            }
        }
    }

    function _computeKV(
        bytes memory payload_, uint256 n, uint256 scratch,
        uint256[12] memory lo
    ) internal pure {
        assembly {
            let pBase := add(payload_, 0x20)
            let xAll := add(scratch, SCR_X_ALL)
            let kBase := add(scratch, SCR_K_BASE)
            let vBase := add(scratch, SCR_V_BASE)
            let wkOff := mload(add(lo, 0x20))   // lo[1]
            let wvOff := mload(add(lo, 0x40))   // lo[2]
            let bkOff := mload(add(lo, 0xE0))   // lo[7]
            let bvOff := mload(add(lo, 0x100))  // lo[8]

            function readI32LE_kv(base, off) -> val {
                let word := mload(add(base, off))
                val := signextend(3, or(or(byte(0, word), shl(8, byte(1, word))), or(shl(16, byte(2, word)), shl(24, byte(3, word)))))
            }

            for { let i := 0 } lt(i, n) { i := add(i, 1) } {
                let xPtr := add(xAll, mul(i, 1280))
                let kDst := add(kBase, mul(i, 1280))
                let vDst := add(vBase, mul(i, 1280))

                // K = x @ Wk + Bk, dynshift
                // Zero K
                { let p := kDst for { let c := 0 } lt(c, 40) { c := add(c, 1) } { mstore(p, 0) p := add(p, 32) } }
                // Matmul: 40 input dims, 40 output dims, row stride = 40 bytes
                for { let d := 0 } lt(d, 40) { d := add(d, 1) } {
                    let xd := mload(add(xPtr, mul(d, 32)))
                    let rowBase := add(pBase, add(wkOff, mul(d, 40)))
                    let wRow0 := mload(rowBase)
                    let wRow1 := mload(add(rowBase, 32))
                    let p := kDst
                    // First 32 output dims
                    for { let c := 0 } lt(c, 32) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(xd, signextend(0, byte(c, wRow0)))))
                        p := add(p, 32)
                    }
                    // Last 8 output dims
                    for { let c := 0 } lt(c, 8) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(xd, signextend(0, byte(c, wRow1)))))
                        p := add(p, 32)
                    }
                }
                // Add bias
                { let p := kDst for { let c := 0 } lt(c, 40) { c := add(c, 1) } { mstore(p, add(mload(p), readI32LE_kv(pBase, add(bkOff, mul(c, 4))))) p := add(p, 32) } }
                // Dynshift K (signed, target=127)
                {
                    let amax := 0
                    let p := kDst
                    for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                        let v := mload(p) let av := v if slt(v, 0) { av := sub(0, v) } if gt(av, amax) { amax := av }
                        p := add(p, 32)
                    }
                    let shft := 0
                    for {} and(gt(sar(shft, amax), 127), lt(shft, 30)) {} { shft := add(shft, 1) }
                    p := kDst
                    for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                        let v := sar(shft, mload(p))
                        if slt(v, sub(0, 127)) { v := sub(0, 127) }
                        if sgt(v, 127) { v := 127 }
                        mstore(p, v)
                        p := add(p, 32)
                    }
                }

                // V = x @ Wv + Bv, dynshift
                { let p := vDst for { let c := 0 } lt(c, 40) { c := add(c, 1) } { mstore(p, 0) p := add(p, 32) } }
                for { let d := 0 } lt(d, 40) { d := add(d, 1) } {
                    let xd := mload(add(xPtr, mul(d, 32)))
                    let rowBase := add(pBase, add(wvOff, mul(d, 40)))
                    let wRow0 := mload(rowBase)
                    let wRow1 := mload(add(rowBase, 32))
                    let p := vDst
                    for { let c := 0 } lt(c, 32) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(xd, signextend(0, byte(c, wRow0)))))
                        p := add(p, 32)
                    }
                    for { let c := 0 } lt(c, 8) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(xd, signextend(0, byte(c, wRow1)))))
                        p := add(p, 32)
                    }
                }
                { let p := vDst for { let c := 0 } lt(c, 40) { c := add(c, 1) } { mstore(p, add(mload(p), readI32LE_kv(pBase, add(bvOff, mul(c, 4))))) p := add(p, 32) } }
                {
                    let amax := 0
                    let p := vDst
                    for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                        let v := mload(p) let av := v if slt(v, 0) { av := sub(0, v) } if gt(av, amax) { amax := av }
                        p := add(p, 32)
                    }
                    let shft := 0
                    for {} and(gt(sar(shft, amax), 127), lt(shft, 30)) {} { shft := add(shft, 1) }
                    p := vDst
                    for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                        let v := sar(shft, mload(p))
                        if slt(v, sub(0, 127)) { v := sub(0, 127) }
                        if sgt(v, 127) { v := 127 }
                        mstore(p, v)
                        p := add(p, 32)
                    }
                }
            }
        }
    }

    function _processPosition(
        bytes memory payload_, uint256 n, uint256 scratch,
        uint256[12] memory lo, uint256 i
    ) internal pure {
        assembly {
            let pBase := add(payload_, 0x20)
            let xAll := add(scratch, SCR_X_ALL)
            let xPtr := add(xAll, mul(i, 1280))

            // Save x for residual into XFIN
            let xfinMem := add(scratch, SCR_XFIN)
            { let s := xPtr let d := xfinMem for { let c := 0 } lt(c, 40) { c := add(c, 1) } { mstore(d, mload(s)) s := add(s, 32) d := add(d, 32) } }

            // Q = x @ Wq + Bq, dynshift
            let qMem := add(scratch, SCR_Q)
            { let p := qMem for { let c := 0 } lt(c, 40) { c := add(c, 1) } { mstore(p, 0) p := add(p, 32) } }

            function readI32LE_pp(base, off) -> val {
                let word := mload(add(base, off))
                val := signextend(3, or(or(byte(0, word), shl(8, byte(1, word))), or(shl(16, byte(2, word)), shl(24, byte(3, word)))))
            }

            {
                let wqOff := mload(lo) // lo[0]
                for { let d := 0 } lt(d, 40) { d := add(d, 1) } {
                    let xd := mload(add(xPtr, mul(d, 32)))
                    let rowBase := add(pBase, add(wqOff, mul(d, 40)))
                    let wRow0 := mload(rowBase)
                    let wRow1 := mload(add(rowBase, 32))
                    let p := qMem
                    for { let c := 0 } lt(c, 32) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(xd, signextend(0, byte(c, wRow0)))))
                        p := add(p, 32)
                    }
                    for { let c := 0 } lt(c, 8) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(xd, signextend(0, byte(c, wRow1)))))
                        p := add(p, 32)
                    }
                }
            }
            {
                let bqOff := mload(add(lo, 0xC0)) // lo[6]
                let p := qMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    mstore(p, add(mload(p), readI32LE_pp(pBase, add(bqOff, mul(c, 4)))))
                    p := add(p, 32)
                }
            }
            // Dynshift Q
            {
                let amax := 0
                let p := qMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    let v := mload(p) let av := v if slt(v, 0) { av := sub(0, v) } if gt(av, amax) { amax := av }
                    p := add(p, 32)
                }
                let shft := 0
                for {} and(gt(sar(shft, amax), 127), lt(shft, 30)) {} { shft := add(shft, 1) }
                p := qMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    let v := sar(shft, mload(p))
                    if slt(v, sub(0, 127)) { v := sub(0, 127) }
                    if sgt(v, 127) { v := 127 }
                    mstore(p, v)
                    p := add(p, 32)
                }
            }

            // --- Attention ---
            let zMem := add(scratch, SCR_Z)
            { let p := zMem for { let c := 0 } lt(c, 40) { c := add(c, 1) } { mstore(p, 0) p := add(p, 32) } }
            let numKeys := add(i, 1)

            function signedFloorDiv_pp(nn, dd) -> val {
                switch slt(nn, 0)
                case 0 { val := sdiv(nn, dd) }
                default { val := sub(0, div(add(sub(0, nn), sub(dd, 1)), dd)) }
            }

            // H=2, HD=20
            for { let h := 0 } lt(h, 2) { h := add(h, 1) } {
                let hOff := mul(mul(h, 20), 32) // h * HD * 32
                let scoresMem := add(scratch, SCR_SCORES)
                let avalsMem := add(scratch, SCR_AVALS)
                let kBase := add(scratch, SCR_K_BASE)
                let vBase := add(scratch, SCR_V_BASE)

                let minScore := 0x7fffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff
                {
                    let sPtr := scoresMem
                    for { let j := 0 } lt(j, numKeys) { j := add(j, 1) } {
                        let dot := 0
                        let qOff := add(qMem, hOff)
                        let kOff := add(add(kBase, mul(j, 1280)), hOff)
                        for { let dd := 0 } lt(dd, 20) { dd := add(dd, 1) } {
                            dot := add(dot, mul(mload(qOff), mload(kOff)))
                            qOff := add(qOff, 32)
                            kOff := add(kOff, 32)
                        }
                        mstore(sPtr, dot)
                        if slt(dot, minScore) { minScore := dot }
                        sPtr := add(sPtr, 32)
                    }
                }

                let aSum := 0
                {
                    let sPtr := scoresMem
                    let aPtr := avalsMem
                    for { let j := 0 } lt(j, numKeys) { j := add(j, 1) } {
                        let w := add(sub(mload(sPtr), minScore), 1)
                        mstore(aPtr, w)
                        aSum := add(aSum, w)
                        sPtr := add(sPtr, 32)
                        aPtr := add(aPtr, 32)
                    }
                }
                if iszero(aSum) { aSum := 1 }

                {
                    let zOff := add(zMem, hOff)
                    let vOff0 := add(vBase, hOff)
                    for { let dd := 0 } lt(dd, 20) { dd := add(dd, 1) } {
                        let nVal := 0
                        let aPtr := avalsMem
                        let vPtr := vOff0
                        for { let j := 0 } lt(j, numKeys) { j := add(j, 1) } {
                            nVal := add(nVal, mul(mload(aPtr), mload(vPtr)))
                            aPtr := add(aPtr, 32)
                            vPtr := add(vPtr, 1280) // stride per position
                        }
                        let zv := signedFloorDiv_pp(nVal, aSum)
                        if slt(zv, sub(0, 127)) { zv := sub(0, 127) }
                        if sgt(zv, 127) { zv := 127 }
                        mstore(zOff, zv)
                        zOff := add(zOff, 32)
                        vOff0 := add(vOff0, 32)
                    }
                }
            }
        }

        // Output projection + FF in a separate assembly block
        _processPositionFF(payload_, scratch, lo, i);
    }

    function _processPositionFF(
        bytes memory payload_, uint256 scratch,
        uint256[12] memory lo, uint256 i
    ) internal pure {
        assembly {
            let pBase := add(payload_, 0x20)
            let xAll := add(scratch, SCR_X_ALL)
            let accMem := add(scratch, SCR_ACC)
            let zMem := add(scratch, SCR_Z)
            let rrMem := add(scratch, SCR_RR)
            let hffMem := add(scratch, SCR_HFF)
            let xfinMem := add(scratch, SCR_XFIN)

            function readI32LE_ff(base, off) -> val {
                let word := mload(add(base, off))
                val := signextend(3, or(or(byte(0, word), shl(8, byte(1, word))), or(shl(16, byte(2, word)), shl(24, byte(3, word)))))
            }

            // --- Output projection: z @ Wo + Bo, dynshift + residual ---
            { let p := accMem for { let c := 0 } lt(c, 40) { c := add(c, 1) } { mstore(p, 0) p := add(p, 32) } }
            {
                let woOff := mload(add(lo, 0x60)) // lo[3]
                for { let d := 0 } lt(d, 40) { d := add(d, 1) } {
                    let zd := mload(add(zMem, mul(d, 32)))
                    let rowBase := add(pBase, add(woOff, mul(d, 40)))
                    let wRow0 := mload(rowBase)
                    let wRow1 := mload(add(rowBase, 32))
                    let p := accMem
                    for { let c := 0 } lt(c, 32) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(zd, signextend(0, byte(c, wRow0)))))
                        p := add(p, 32)
                    }
                    for { let c := 0 } lt(c, 8) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(zd, signextend(0, byte(c, wRow1)))))
                        p := add(p, 32)
                    }
                }
            }
            {
                let boOff := mload(add(lo, 0x120)) // lo[9]
                let p := accMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    mstore(p, add(mload(p), readI32LE_ff(pBase, add(boOff, mul(c, 4)))))
                    p := add(p, 32)
                }
            }
            // Dynshift ACC (output)
            {
                let amax := 0
                let p := accMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    let v := mload(p) let av := v if slt(v, 0) { av := sub(0, v) } if gt(av, amax) { amax := av }
                    p := add(p, 32)
                }
                let shft := 0
                for {} and(gt(sar(shft, amax), 127), lt(shft, 30)) {} { shft := add(shft, 1) }
                p := accMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    let v := sar(shft, mload(p))
                    if slt(v, sub(0, 127)) { v := sub(0, 127) }
                    if sgt(v, 127) { v := 127 }
                    mstore(p, v)
                    p := add(p, 32)
                }
            }
            // r = clip(x + o_norm)
            {
                let xp := xfinMem let ap := accMem let rp := rrMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    let rv := add(mload(xp), mload(ap))
                    if slt(rv, sub(0, 127)) { rv := sub(0, 127) }
                    if sgt(rv, 127) { rv := 127 }
                    mstore(rp, rv)
                    xp := add(xp, 32) ap := add(ap, 32) rp := add(rp, 32)
                }
            }

            // --- FF Up: r @ Wup + Bup, ReLU, dynshift unsigned ---
            // FF=80, so 80 output dims
            { let p := hffMem for { let c := 0 } lt(c, 80) { c := add(c, 1) } { mstore(p, 0) p := add(p, 32) } }
            {
                let wupOff := mload(add(lo, 0x80)) // lo[4]
                // Wup is [40, 80], each row is 80 bytes
                for { let d := 0 } lt(d, 40) { d := add(d, 1) } {
                    let rd := mload(add(rrMem, mul(d, 32)))
                    let rowBase := add(pBase, add(wupOff, mul(d, 80)))
                    let w0 := mload(rowBase)
                    let w1 := mload(add(rowBase, 32))
                    let w2 := mload(add(rowBase, 64))
                    // First 32 output dims from w0
                    { let p := hffMem for { let c := 0 } lt(c, 32) { c := add(c, 1) } { mstore(p, add(mload(p), mul(rd, signextend(0, byte(c, w0))))) p := add(p, 32) } }
                    // Next 32 output dims from w1
                    { let p := add(hffMem, 1024) for { let c := 0 } lt(c, 32) { c := add(c, 1) } { mstore(p, add(mload(p), mul(rd, signextend(0, byte(c, w1))))) p := add(p, 32) } }
                    // Last 16 output dims from w2
                    { let p := add(hffMem, 2048) for { let c := 0 } lt(c, 16) { c := add(c, 1) } { mstore(p, add(mload(p), mul(rd, signextend(0, byte(c, w2))))) p := add(p, 32) } }
                }
            }
            // Add bias + ReLU for all 80 dims
            {
                let bupOff := mload(add(lo, 0x140)) // lo[10]
                let p := hffMem
                for { let c := 0 } lt(c, 80) { c := add(c, 1) } {
                    let v := add(mload(p), readI32LE_ff(pBase, add(bupOff, mul(c, 4))))
                    if slt(v, 0) { v := 0 }
                    mstore(p, v)
                    p := add(p, 32)
                }
            }
            // Dynshift unsigned (target=255) for 80 dims
            {
                let amax := 0
                let p := hffMem
                for { let c := 0 } lt(c, 80) { c := add(c, 1) } { let v := mload(p) if gt(v, amax) { amax := v } p := add(p, 32) }
                let shft := 0
                for {} and(gt(shr(shft, amax), 255), lt(shft, 30)) {} { shft := add(shft, 1) }
                p := hffMem
                for { let c := 0 } lt(c, 80) { c := add(c, 1) } { let v := shr(shft, mload(p)) if gt(v, 255) { v := 255 } mstore(p, v) p := add(p, 32) }
            }

            // --- FF Down: h @ Wdown + Bdown, dynshift + residual ---
            // Wdown is [80, 40], each row is 40 bytes, 80 rows
            { let p := accMem for { let c := 0 } lt(c, 40) { c := add(c, 1) } { mstore(p, 0) p := add(p, 32) } }
            {
                let wdownOff := mload(add(lo, 0xA0)) // lo[5]
                for { let d := 0 } lt(d, 80) { d := add(d, 1) } {
                    let hv := mload(add(hffMem, mul(d, 32)))
                    let rowBase := add(pBase, add(wdownOff, mul(d, 40)))
                    let wRow0 := mload(rowBase)
                    let wRow1 := mload(add(rowBase, 32))
                    let p := accMem
                    for { let c := 0 } lt(c, 32) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(hv, signextend(0, byte(c, wRow0)))))
                        p := add(p, 32)
                    }
                    for { let c := 0 } lt(c, 8) { c := add(c, 1) } {
                        mstore(p, add(mload(p), mul(hv, signextend(0, byte(c, wRow1)))))
                        p := add(p, 32)
                    }
                }
            }
            {
                let bdownOff := mload(add(lo, 0x160)) // lo[11]
                let p := accMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    mstore(p, add(mload(p), readI32LE_ff(pBase, add(bdownOff, mul(c, 4)))))
                    p := add(p, 32)
                }
            }
            // Dynshift ACC (down)
            {
                let amax := 0
                let p := accMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    let v := mload(p) let av := v if slt(v, 0) { av := sub(0, v) } if gt(av, amax) { amax := av }
                    p := add(p, 32)
                }
                let shft := 0
                for {} and(gt(sar(shft, amax), 127), lt(shft, 30)) {} { shft := add(shft, 1) }
                p := accMem
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    let v := sar(shft, mload(p))
                    if slt(v, sub(0, 127)) { v := sub(0, 127) }
                    if sgt(v, 127) { v := 127 }
                    mstore(p, v)
                    p := add(p, 32)
                }
            }
            // out = clip(r + d_norm) -> X_ALL[i]
            {
                let rp := rrMem let ap := accMem let xDst := add(xAll, mul(i, 1280))
                for { let c := 0 } lt(c, 40) { c := add(c, 1) } {
                    let ov := add(mload(rp), mload(ap))
                    if slt(ov, sub(0, 127)) { ov := sub(0, 127) }
                    if sgt(ov, 127) { ov := 127 }
                    mstore(xDst, ov)
                    rp := add(rp, 32) ap := add(ap, 32) xDst := add(xDst, 32)
                }
            }
        }
    }

    function _headProjection(bytes memory payload_, uint256 n, uint256 scratch)
        internal pure returns (uint256 token, int256 winningLogit)
    {
        assembly {
            let pBase := add(payload_, 0x20)
            let xLast := add(add(scratch, SCR_X_ALL), mul(sub(n, 1), 1280))
            // Reuse K_BASE area for logits (384 * 32 = 12288 bytes, fits in 122880)
            let LOGITS := add(scratch, SCR_K_BASE)

            function readI32LE_hd(base, off) -> val {
                let word := mload(add(base, off))
                val := signextend(3, or(or(byte(0, word), shl(8, byte(1, word))), or(shl(16, byte(2, word)), shl(24, byte(3, word)))))
            }

            // Zero 384 logit slots
            { let lPtr := LOGITS let lEnd := add(LOGITS, 12288) for {} lt(lPtr, lEnd) { lPtr := add(lPtr, 32) } { mstore(lPtr, 0) } }

            // Whead is [40, 384]: 40 rows, each 384 bytes = 12 × 32-byte words
            // Use a loop over words to avoid stack-too-deep
            for { let d := 0 } lt(d, 40) { d := add(d, 1) } {
                let xd := mload(add(xLast, mul(d, 32)))
                let rowBase := add(pBase, add(44800, mul(d, 384)))
                for { let w := 0 } lt(w, 12) { w := add(w, 1) } {
                    let wWord := mload(add(rowBase, mul(w, 32)))
                    let lPtr := add(LOGITS, mul(w, 1024))
                    for { let t := 0 } lt(t, 32) { t := add(t, 1) } {
                        mstore(lPtr, add(mload(lPtr), mul(xd, signextend(0, byte(t, wWord)))))
                        lPtr := add(lPtr, 32)
                    }
                }
            }

            let bestLogit := 0x8000000000000000000000000000000000000000000000000000000000000000
            let bestToken := 0

            // Token 0 (EOS) logit
            { let v := add(mload(LOGITS), readI32LE_hd(pBase, 62400)) bestLogit := v }

            // Scan eligible tokens 4..383
            {
                let lPtr := add(LOGITS, 128) // token 4 = offset 4*32=128
                for { let t := 4 } lt(t, 384) { t := add(t, 1) } {
                    let v := add(mload(lPtr), readI32LE_hd(pBase, add(62400, mul(t, 4))))
                    if sgt(v, bestLogit) { bestLogit := v bestToken := t }
                    lPtr := add(lPtr, 32)
                }
            }

            token := bestToken
            winningLogit := bestLogit
        }
    }
}
