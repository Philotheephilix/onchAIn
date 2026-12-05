# LayerZero V2 OApp on Hedera -- Research Notes

> Researched 2026-12-05 from official LayerZero documentation and on-chain verification.

---

## 1. What Is an OApp?

An OApp (Omnichain Application) is LayerZero V2's push-based message-passing standard for crosschain data transfer and external function calls. An OApp contract inherits from `OApp.sol`, which unifies `OAppSender` (outbound) and `OAppReceiver` (inbound) into a single abstract base.

**Source:** https://docs.layerzero.network/v2/developers/evm/oapp/overview

### Core Inheritance

```solidity
import { OApp, Origin, MessagingFee } from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";

abstract contract OApp is OAppSender, OAppReceiver {
    constructor(address _endpoint, address _delegate) OAppCore(_endpoint, _delegate) {}
}
```

**Source:** https://raw.githubusercontent.com/LayerZero-Labs/devtools/main/packages/oapp-evm/contracts/oapp/OApp.sol

### Constructor Parameters

| Parameter     | Type    | Description                                                 |
|---------------|---------|-------------------------------------------------------------|
| `_endpoint`   | address | The local chain's LayerZero EndpointV2 contract address     |
| `_delegate`   | address | Address permitted to configure the OApp via the endpoint    |

The constructor calls `endpoint.setDelegate(_delegate)` and stores the endpoint as an immutable.

**Source:** https://raw.githubusercontent.com/LayerZero-Labs/devtools/main/packages/oapp-evm/contracts/oapp/OAppCore.sol

### State Variables (from OAppCore)

```solidity
ILayerZeroEndpointV2 public immutable endpoint;
mapping(uint32 eid => bytes32 peer) public peers;
```

**Source:** https://raw.githubusercontent.com/LayerZero-Labs/devtools/main/packages/oapp-evm/contracts/oapp/OAppCore.sol

---

## 2. Key Functions

### 2.1 `_lzSend` (Outbound -- from OAppSender)

Sends a crosschain message by calling `EndpointV2.send()` with attached native fee.

```solidity
_lzSend(
    uint32 _dstEid,           // destination chain Endpoint ID
    bytes memory _message,    // ABI-encoded payload
    bytes memory _options,    // gas/executor instructions (Type 3)
    MessagingFee memory _fee, // {nativeFee, lzTokenFee}
    address payable _refundAddress
) internal virtual returns (MessagingReceipt memory receipt);
```

Internally:
1. `_payNative(_fee.nativeFee)` -- requires `msg.value == _nativeFee` (reverts with `NotEnoughNative` otherwise)
2. If `_fee.lzTokenFee > 0`, calls `_payLzToken()` with SafeERC20 transfer
3. Calls `endpoint.send{value: messageValue}(MessagingParams(...))`

**Source:** https://docs.layerzero.network/v2/developers/evm/oapp/overview ; https://raw.githubusercontent.com/LayerZero-Labs/devtools/main/packages/oapp-evm/contracts/oapp/OAppSender.sol

### 2.2 `_lzReceive` (Inbound -- from OAppReceiver)

Abstract internal function that subclasses MUST implement. Called by the public `lzReceive()` after two security checks.

```solidity
function _lzReceive(
    Origin calldata _origin,     // { srcEid, sender (bytes32), nonce }
    bytes32 _guid,               // globally unique identifier
    bytes calldata _message,     // the decoded payload
    address _executor,           // executor that delivered the message
    bytes calldata _extraData    // additional data from executor
) internal virtual;
```

The public `lzReceive()` enforces:
1. `msg.sender == address(endpoint)` -- only the endpoint can call
2. `_getPeerOrRevert(_origin.srcEid) == _origin.sender` -- sender must be a registered peer

```solidity
function lzReceive(
    Origin calldata _origin,
    bytes32 _guid,
    bytes calldata _message,
    address _executor,
    bytes calldata _extraData
) public payable virtual {
    if (address(endpoint) != msg.sender) revert OnlyEndpoint(msg.sender);
    if (_getPeerOrRevert(_origin.srcEid) != _origin.sender)
        revert OnlyPeer(_origin.srcEid, _origin.sender);
    _lzReceive(_origin, _guid, _message, _executor, _extraData);
}
```

**Source:** https://raw.githubusercontent.com/LayerZero-Labs/devtools/main/packages/oapp-evm/contracts/oapp/OAppReceiver.sol

### 2.3 `setPeer` (Peer Registration)

Whitelists a remote OApp address per chain. Owner-only. Must be called on BOTH sides before messages can flow.

```solidity
function setPeer(uint32 _eid, bytes32 _peer) public virtual onlyOwner;
```

The peer address uses `bytes32` to support non-EVM chains. For EVM addresses, zero-pad to 32 bytes:

```solidity
bytes32 peer = bytes32(uint256(uint160(remoteContractAddress)));
```

**Source:** https://docs.layerzero.network/v2/developers/evm/getting-started ; https://raw.githubusercontent.com/LayerZero-Labs/devtools/main/packages/oapp-evm/contracts/oapp/OAppCore.sol

### 2.4 `_quote` / `quote` (Fee Estimation)

Queries the send library and workers (DVNs + Executor) for the fee to send a message.

```solidity
function _quote(
    uint32 _dstEid,
    bytes memory _message,
    bytes memory _options,
    bool _payInLzToken
) internal view virtual returns (MessagingFee memory fee);
```

Returns `MessagingFee { uint256 nativeFee; uint256 lzTokenFee; }`.

**Usage pattern:**
```solidity
// 1. Quote
MessagingFee memory fee = _quote(dstEid, payload, options, false);
// 2. Send with the quoted fee
_lzSend(dstEid, payload, options, fee, payable(msg.sender));
```

The caller must pass `msg.value >= fee.nativeFee` or the send reverts.

**Source:** https://docs.layerzero.network/v2/developers/evm/oapp/overview

---

## 3. Message Options & Executor

### 3.1 OptionsBuilder Library

Options are serialized byte instructions that tell the off-chain infrastructure (DVNs and Executors) how to handle message execution on the destination chain.

```solidity
using OptionsBuilder for bytes;

bytes memory options = OptionsBuilder.newOptions()
    .addExecutorLzReceiveOption(50000, 0)   // 50k gas, 0 value
    .toBytes();
```

**Source:** https://docs.layerzero.network/v2/developers/evm/protocol-gas-settings/options

### 3.2 Available Option Types

| Option                    | Function                                                | Purpose                               |
|---------------------------|---------------------------------------------------------|---------------------------------------|
| **lzReceive**             | `addExecutorLzReceiveOption(gas, value)`                | Gas for destination `lzReceive` call  |
| **lzCompose**             | `addExecutorLzComposeOption(index, gas, value)`         | Gas for composed message legs         |
| **nativeDrop**            | `addExecutorNativeDropOption(amount, receiverBytes32)`  | Drop native tokens to any address     |
| **orderedExecution**      | `addExecutorOrderedExecutionOption()`                   | Force ordered message delivery        |

When multiples of `lzReceive` option are added, they are **summed** by the executor.

**Source:** https://docs.layerzero.network/v2/developers/evm/protocol-gas-settings/options ; https://raw.githubusercontent.com/LayerZero-Labs/devtools/main/packages/oapp-evm/contracts/oapp/libs/OptionsBuilder.sol

### 3.3 TypeScript Options Construction

```typescript
import { Options } from '@layerzerolabs/lz-v2-utilities';

const options = Options.newOptions()
    .addExecutorLzReceiveOption(50000, 0)
    .toBytes();
```

**Source:** https://docs.layerzero.network/v2/developers/evm/protocol-gas-settings/options

### 3.4 Enforced Options (OAppOptionsType3)

Owner can set minimum gas parameters per destination chain and message type. The `combineOptions()` function merges enforced defaults with caller-supplied extras.

```solidity
mapping(uint32 eid => mapping(uint16 msgType => bytes enforcedOption)) public enforcedOptions;
```

Configuration:
```solidity
setEnforcedOptions([
    EnforcedOptionParam({
        eid: dstEid,
        msgType: SEND, // uint16 message type constant
        options: OptionsBuilder.newOptions().addExecutorLzReceiveOption(80000, 0)
    })
]);
```

Enforced options are **only available for Type 3 options** (types 1 and 2 do not support combining).

When both enforced and caller options are present, `combineOptions()` strips the first 2 bytes from caller options and appends the remainder to the enforced options. Duplicate option types (e.g., two gas limits) are **additive** -- e.g., enforced 200k + caller 100k = 300k gas.

**Source:** https://raw.githubusercontent.com/LayerZero-Labs/devtools/main/packages/oapp-evm/contracts/oapp/libs/OAppOptionsType3.sol ; https://docs.layerzero.network/v2/developers/evm/oapp/overview

### 3.5 Pre-encoded Options for Simple Messages

For a simple message with 50,000 gas, use this pre-encoded hex:
```
0x0003010011010000000000000000000000000000c350
```

**Source:** https://docs.layerzero.network/v2/developers/evm/getting-started

---

## 4. EndpointV2 Addresses & EIDs

### 4.1 Hedera Testnet

| Property        | Value                                        |
|-----------------|----------------------------------------------|
| **EID**         | `40285` (`HEDERA_V2_TESTNET`)                |
| **EndpointV2**  | `0xbD672D1562Dd32C23B563C989d8140122483631d` |
| **Contract ID** | `0.0.4339808`                                |
| **Chain ID**    | `296`                                        |
| **RPC**         | `https://testnet.hashio.io/api`              |

**EID source:** `@layerzerolabs/lz-definitions` npm package v4.0.18, enum `TestnetV2EndpointId.HEDERA_V2_TESTNET = 40285`

**EndpointV2 address verification:** Confirmed on-chain via Hedera Mirror Node API (`testnet.mirrornode.hedera.com/api/v1/contracts/0xbD672D...`) -- contract exists at `0.0.4339808`, created 2024-05-10, bytecode length 24005 bytes. Also verified via `eth_getCode` on `testnet.hashio.io/api`.

### 4.2 Hedera Mainnet

| Property | Value   |
|----------|---------|
| **EID**  | `30316` (`HEDERA_V2_MAINNET`) |

**Source:** `@layerzerolabs/lz-definitions` npm package v4.0.18, enum `MainnetV2EndpointId.HEDERA_V2_MAINNET = 30316`

### 4.3 Ethereum Sepolia

| Property        | Value                                        |
|-----------------|----------------------------------------------|
| **EID**         | `40161` (`SEPOLIA_V2_TESTNET`)               |
| **EndpointV2**  | `0x6EDCE65403992e310A62460808c4b910D972f10f` |
| **Chain ID**    | `11155111`                                   |

**EID source:** `@layerzerolabs/lz-definitions` npm package v4.0.18, enum `TestnetV2EndpointId.SEPOLIA_V2_TESTNET = 40161`

**EndpointV2 address source:** LayerZero V2 Getting Started tutorial (https://docs.layerzero.network/v2/developers/evm/getting-started) lists Ethereum Sepolia endpoint as `0x6edce65403992e310a62460808c4b910d972f10f`. Verified on-chain via `eth_getCode` on `ethereum-sepolia-rpc.publicnode.com` -- bytecode length 24005 bytes (identical to Hedera testnet deployment, strong indicator of same contract).

### 4.4 EID Format Convention

- `30xxx` = mainnet chains
- `40xxx` = testnet chains
- EID values have **no relation** to Chain ID values

**Source:** https://docs.layerzero.network/v2/developers/evm/technical-reference/deployed-contracts

---

## 5. Sending a Message: Hedera -> Sepolia (Complete Flow)

### 5.1 Contract Implementation

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import { OApp, Origin, MessagingFee } from "@layerzerolabs/oapp-evm/contracts/oapp/OApp.sol";
import { OAppOptionsType3 } from "@layerzerolabs/oapp-evm/contracts/oapp/libs/OAppOptionsType3.sol";
import { OptionsBuilder } from "@layerzerolabs/oapp-evm/contracts/oapp/libs/OptionsBuilder.sol";

contract PolicySync is OApp, OAppOptionsType3 {
    using OptionsBuilder for bytes;

    uint16 public constant MSG_TYPE_POLICY = 1;

    // Emitted when a policy update is received
    event PolicyReceived(uint32 srcEid, bytes32 sender, bytes payload);

    constructor(
        address _endpoint,
        address _owner
    ) OApp(_endpoint, _owner) {}

    /// @notice Send a blocklist/policy update to the remote chain
    function sendPolicy(
        uint32 _dstEid,
        bytes calldata _policyData,
        bytes calldata _extraOptions
    ) external payable {
        bytes memory options = combineOptions(_dstEid, MSG_TYPE_POLICY, _extraOptions);
        MessagingFee memory fee = _quote(_dstEid, _policyData, options, false);
        _lzSend(_dstEid, _policyData, options, fee, payable(msg.sender));
    }

    /// @notice Quote the fee for sending a policy update
    function quotePolicy(
        uint32 _dstEid,
        bytes calldata _policyData,
        bytes calldata _extraOptions,
        bool _payInLzToken
    ) external view returns (MessagingFee memory fee) {
        bytes memory options = combineOptions(_dstEid, MSG_TYPE_POLICY, _extraOptions);
        fee = _quote(_dstEid, _policyData, options, _payInLzToken);
    }

    /// @notice Handle incoming crosschain message
    function _lzReceive(
        Origin calldata _origin,
        bytes32 /*_guid*/,
        bytes calldata _message,
        address /*_executor*/,
        bytes calldata /*_extraData*/
    ) internal override {
        emit PolicyReceived(_origin.srcEid, _origin.sender, _message);
        // Decode and apply the policy update here
    }
}
```

**Source:** Pattern derived from https://docs.layerzero.network/v2/developers/evm/oapp/overview and https://docs.layerzero.network/v2/developers/evm/oapp/message-design-patterns

### 5.2 Deployment Steps

1. **Deploy on Hedera testnet** with `_endpoint = 0xbD672D1562Dd32C23B563C989d8140122483631d`
2. **Deploy on Ethereum Sepolia** with `_endpoint = 0x6EDCE65403992e310A62460808c4b910D972f10f`
3. **Set peers on both chains:**
   ```solidity
   // On Hedera: register the Sepolia contract
   policySync.setPeer(40161, bytes32(uint256(uint160(sepoliaContractAddress))));
   // On Sepolia: register the Hedera contract
   policySync.setPeer(40285, bytes32(uint256(uint160(hederaContractAddress))));
   ```
4. **Set enforced options** (minimum gas for destination lzReceive):
   ```solidity
   policySync.setEnforcedOptions([
       EnforcedOptionParam(40161, 1, OptionsBuilder.newOptions().addExecutorLzReceiveOption(80000, 0))
   ]);
   ```

**Source:** https://docs.layerzero.network/v2/developers/evm/getting-started ; https://docs.layerzero.network/v2/developers/evm/oapp/overview

### 5.3 Sending from Hedera

```javascript
// Using ethers.js
const policyData = ethers.AbiCoder.defaultAbiCoder().encode(
    ["address[]"], // e.g., blocklist addresses
    [[blockedAddr1, blockedAddr2]]
);

const options = "0x0003010011010000000000000000000000000000c350"; // 50k gas

// Quote first
const fee = await policySync.quotePolicy(40161, policyData, options, false);

// Send with fee attached
await policySync.sendPolicy(40161, policyData, options, { value: fee.nativeFee });
```

### 5.4 Message Flow

1. `sendPolicy()` calls `_lzSend()` which calls `EndpointV2.send()` on Hedera
2. DVNs (Decentralized Verifier Networks) verify the packet on the source chain
3. After verification, the Executor calls `lzReceive()` on the Sepolia EndpointV2
4. EndpointV2 calls `lzReceive()` on the destination OApp contract
5. After security checks, `_lzReceive()` is invoked with the decoded payload

Track message delivery at: `https://testnet.layerzeroscan.com/`

**Source:** https://docs.layerzero.network/v2/developers/evm/getting-started

---

## 6. Post-Deployment Configuration

### 6.1 DVN & Executor Configuration

Configure via `setConfig()` on the endpoint or via `layerzero.config.ts` + CLI.

**Send config (source chain):**
- **UlnConfig** (security): `confirmations, requiredDVNCount, optionalDVNCount, optionalDVNThreshold, requiredDVNs[], optionalDVNs[]`
- **ExecutorConfig**: `maxMessageSize, executorAddress`

Config type constants:
- `EXECUTOR_CONFIG_TYPE = 1`
- `ULN_CONFIG_TYPE = 2`

**Receive config (destination chain):**
- Same `UlnConfig` structure via `RECEIVE_CONFIG_TYPE = 2`

**Security warning:** Production deployments should use multiple required DVNs from independent operators. A single-DVN configuration means a compromise of that one verifier results in unrestricted forged messages.

**Source:** https://docs.layerzero.network/v2/developers/evm/oapp/overview

### 6.2 layerzero.config.ts (Hardhat Tooling)

```typescript
import { EndpointId } from '@layerzerolabs/lz-definitions';
import type { OAppOmniGraphHardhat, OmniPointHardhat } from '@layerzerolabs/toolbox-hardhat';

const hederaContract: OmniPointHardhat = {
    eid: EndpointId.HEDERA_V2_TESTNET, // 40285
    contractName: 'PolicySync',
};

const sepoliaContract: OmniPointHardhat = {
    eid: EndpointId.SEPOLIA_V2_TESTNET, // 40161
    contractName: 'PolicySync',
};

const config: OAppOmniGraphHardhat = {
    contracts: [
        { contract: hederaContract },
        { contract: sepoliaContract },
    ],
    connections: [
        { from: hederaContract, to: sepoliaContract },
        { from: sepoliaContract, to: hederaContract },
    ],
};

export default config;
```

Wire with: `npx hardhat lz:oapp:wire --oapp-config layerzero.config.ts`

**Source:** https://docs.layerzero.network/v2/developers/evm/create-lz-oapp/start

### 6.3 Admin Functions (Owner-only)

| Function              | Purpose                                           |
|-----------------------|---------------------------------------------------|
| `setPeer(eid, peer)`  | Whitelist remote OApp per chain                   |
| `setDelegate(addr)`   | Change endpoint delegate                          |
| `setEnforcedOptions`  | Set minimum gas/value per message type             |
| `setSendLibrary`      | Override send library (default: SendUln302)        |
| `setReceiveLibrary`   | Override receive library (default: ReceiveUln302)  |
| `setConfig`           | Adjust DVN/Executor parameters                     |

**Source:** https://docs.layerzero.network/v2/developers/evm/oapp/overview

---

## 7. Hedera-Specific Deployment Caveats

### 7.1 HBAR = 8 Decimals (NOT 18)

Inside Hedera EVM, `msg.value` is denominated in **tinybars** (8 decimals), not wei (18 decimals). This is critical for LayerZero fee payment:
- `_payNative()` requires `msg.value == _nativeFee`
- Fee quotes from `_quote()` will return values in tinybars on Hedera
- No conversion is needed within the same chain, but be aware when comparing fee values crosschain

**Source:** https://docs.hedera.com/hedera/core-concepts/smart-contracts/deploying-smart-contracts (Solidity variables table: "`msg.value` is denominated in tinybars, not wei")

### 7.2 Broken/Modified Opcodes

| Opcode         | Standard EVM              | Hedera Behavior                    |
|----------------|---------------------------|------------------------------------|
| `BLOCKHASH`    | Hash of given block       | Returns 0                          |
| `COINBASE`     | Miner/validator address   | Returns account `0.0.98`           |
| `PREVRANDAO`   | Randomness beacon         | Returns 0                          |
| `BASEFEE`      | Current base fee          | Returns 0                          |
| `SELFDESTRUCT` | Destroys contract         | Transfers funds but address not reusable |

None of these are used by LayerZero's OApp contracts, so they should not cause issues.

**Source:** https://docs.hedera.com/hedera/core-concepts/smart-contracts/deploying-smart-contracts

### 7.3 Contract Size Limit

Hedera supports ~24KB for contract creation bytecode (similar to Ethereum). Jumbo Ethereum transactions (HIP-1086) expand `callData` capacity for deploying complex contracts (~128KB for contract calls).

**Source:** https://docs.hedera.com/hedera/core-concepts/smart-contracts/deploying-smart-contracts

### 7.4 Gas Limit

Hedera testnet supports up to 10M gas per transaction (network-configurable).

**Source:** BRIEF.md (confirmed by Hedera docs general guidance)

### 7.5 CREATE2 Address Behavior

**Critical caveat for deterministic deployments:** Hedera supports the CREATE2 opcode (confirmed by `hashgraph/hedera-smart-contracts` repo which includes CREATE2 examples and OpenZeppelin's `Create2.sol`). However, Hedera assigns contracts a sequential entity number (`0.0.X`) and derives the EVM address from that entity number as a "long-zero" address (12 zero bytes + entity number). This means:

- CREATE2 on Hedera does NOT produce the same address as `keccak256(0xff ++ deployer ++ salt ++ init_code_hash)` would on Ethereum
- The contract gets a Hedera-assigned `0.0.X` entity number, and its EVM address is derived from that number
- This is why the LayerZero EndpointV2 on Hedera (`0xbD672D1562Dd32C23B563C989d8140122483631d`) is at a different address than on other chains (`0x6EDCE65403992e310A62460808c4b910D972f10f` on Sepolia and many other chains)
- The nonce discrepancy document in `hashgraph/hedera-smart-contracts` explicitly lists "CREATE2 failures" as a known discrepancy scenario

**Practical implication:** You cannot rely on CREATE2 to get the same contract address on Hedera as on Ethereum. Each chain will have different OApp addresses, which is handled by the `setPeer()` mechanism.

**Source:** `hashgraph/hedera-smart-contracts` repo (CREATE2 examples); Hedera Mirror Node verification (EndpointV2 at `0.0.4339808` = `0xbD672D...` which is a non-standard address); https://docs.hedera.com/hedera/core-concepts/accounts/account-properties

### 7.6 `fallback()` / `receive()` Not Triggered by HAPI Transfers

Native HBAR transfers via Hedera's native API (HAPI) do NOT trigger `fallback()` or `receive()` on the target contract. Only EVM-routed transfers do. This should not affect LayerZero since all interactions go through EVM calls.

**Source:** https://docs.hedera.com/hedera/core-concepts/smart-contracts/deploying-smart-contracts

### 7.7 `tx.gasprice` Is Fixed

`tx.gasprice` is fixed by the network fee schedule in tinybars per gas, not dynamically determined by a mempool.

**Source:** https://docs.hedera.com/hedera/core-concepts/smart-contracts/deploying-smart-contracts

---

## 8. Mirroring Data to Hedera (Verdict -> HCS)

The LayerZero message arriving on Hedera via `_lzReceive()` can trigger an HCS (Hedera Consensus Service) write inside the same transaction or as a follow-up. The pattern:

1. Sepolia hook produces a verdict
2. Send verdict Sepolia -> Hedera via LayerZero
3. On Hedera, `_lzReceive()` decodes the verdict and writes it to an HCS topic

However, **writing to HCS from within a Solidity contract requires calling the HTS system contract**, which may not support HCS operations directly. The more practical pattern is:

1. LayerZero delivers the verdict to the Hedera OApp contract
2. The contract emits an event
3. An off-chain relay (or the agent itself) reads the event and writes to HCS via the Hedera SDK

Alternatively, the agent can listen for the LayerZero message delivery event on Hedera and then submit the HCS message.

**Source:** Architectural inference from LayerZero message flow + Hedera HCS documentation patterns

---

## 9. NPM Packages Required

| Package                                    | Purpose                                   |
|--------------------------------------------|-------------------------------------------|
| `@layerzerolabs/oapp-evm`                  | OApp, OAppCore, OAppSender, OAppReceiver  |
| `@layerzerolabs/lz-evm-protocol-v2`        | EndpointV2 interfaces                     |
| `@layerzerolabs/lz-definitions`            | EndpointId enums (40285, 40161, etc.)     |
| `@layerzerolabs/lz-v2-utilities`           | TypeScript `Options` builder              |
| `@layerzerolabs/toolbox-hardhat`           | Hardhat OApp deployment + wiring CLI      |
| `@openzeppelin/contracts`                  | Ownable, SafeERC20 (OApp dependencies)    |

**Source:** https://docs.layerzero.network/v2/developers/evm/create-lz-oapp/start

Scaffold a project: `npx create-lz-oapp@latest` (select OApp template)

**Source:** https://docs.layerzero.network/v2/developers/evm/create-lz-oapp/start

---

## 10. Contradictions with BRIEF.md

### 10.1 Sepolia EndpointV2 Address -- CONFIRMED CORRECT (not in brief)

The brief does not list the Sepolia EndpointV2 address. The official address from LayerZero docs is `0x6EDCE65403992e310A62460808c4b910D972f10f`, verified on-chain.

### 10.2 Hedera Testnet EndpointV2 -- CONFIRMED

BRIEF.md states: `EndpointV2 0xbD672D1562Dd32C23B563C989d8140122483631d`
- **Verified** via Hedera Mirror Node: contract exists at `0.0.4339808`, created 2024-05-10
- **Verified** via `eth_getCode` on Hedera testnet RPC: 24005 bytes of bytecode (matches Sepolia deployment size)

### 10.3 Hedera Testnet EID -- CONFIRMED

BRIEF.md states: `EID 40285`
- **Verified** via `@layerzerolabs/lz-definitions` v4.0.18: `TestnetV2EndpointId.HEDERA_V2_TESTNET = 40285`

### 10.4 Hedera Mainnet EID -- CONFIRMED

BRIEF.md states: `Mainnet EID 30316`
- **Verified** via `@layerzerolabs/lz-definitions` v4.0.18: `MainnetV2EndpointId.HEDERA_V2_MAINNET = 30316`

### 10.5 "LayerZero must be load-bearing" -- ARCHITECTURAL NOTE

The brief says LayerZero must be "load-bearing, not decorative (policy/blocklist sync + verdict mirror)." This is achievable:
- **Hedera -> Sepolia:** Sync blocklist/policy updates from the Hedera source-of-truth to the Sepolia hook
- **Sepolia -> Hedera:** Mirror verdicts back to Hedera for HCS audit trail
- Both directions require functional OApp deployment on both chains with proper peer configuration

**No contradictions found between BRIEF.md and official documentation for LayerZero-specific claims.**

---

## 11. Unresolved Questions

1. **Hedera testnet DVN/Executor addresses:** The specific SendUln302, ReceiveUln302, DVN, and Executor addresses deployed on Hedera testnet could not be confirmed from official documentation. The LayerZero deployed-contracts documentation pages returned only index-level content. These addresses are needed for manual `setConfig()` calls but may not be needed if using the CLI wiring tool (`lz:oapp:wire`) which resolves defaults automatically.

2. **Hedera CREATE2 exact semantics:** While CREATE2 is confirmed supported on Hedera, the exact address derivation behavior (whether it uses `keccak256(0xff, sender, salt, codeHash)` internally but then maps to a Hedera entity number, or uses a completely different address scheme) is not fully documented. The practical implication (different addresses on Hedera vs Ethereum) is confirmed.

3. **LayerZero fee denomination on Hedera:** When `_quote()` returns `nativeFee` on Hedera, it should be in tinybars (8 decimals). This needs testing to confirm the LayerZero infrastructure correctly handles Hedera's non-standard decimal system.

4. **Default pathway availability Hedera <-> Sepolia:** Whether a default DVN/Executor pathway exists between Hedera testnet (40285) and Ethereum Sepolia (40161), or if custom DVN configuration is required. The LayerZero Scan tool at `layerzeroscan.com/tools/defaults?version=V2` can verify this but returned rate-limit errors during research.

5. **Hedera testnet HBAR faucet adequacy:** LayerZero messages require fees on both source and destination chains. The faucet at `portal.hedera.com` needs to provide sufficient HBAR for testing.

6. **`_payNative` exact-match requirement:** OAppSender's `_payNative()` requires `msg.value == _nativeFee` exactly. On Hedera where fee precision is in tinybars (8 decimals), rounding issues are possible. Testing needed.
