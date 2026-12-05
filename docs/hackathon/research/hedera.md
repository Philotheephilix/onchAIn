# Hedera Research Notes — Agentic Markets Hackathon

> Researched 2026-12-05. Every non-trivial fact is followed by its official source URL.
> Where the BRIEF.md claim diverges from official docs, a **CONTRADICTION** callout appears.

---

## 1. Hedera Consensus Service (HCS) — Topic Create + Message Submit

### SDK Package

The official SDK has migrated to the **Hiero** namespace. New projects should use `@hiero-ledger/sdk`; the legacy `@hashgraph/sdk` package still exists but the docs now recommend Hiero.
> Source: https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/create-a-topic

Both package names currently work. The `hedera-agent-kit-js` quick-start installs `@hiero-ledger/sdk`.
> Source: https://github.com/hashgraph/hedera-agent-kit-js (README quick-start section)

### TopicCreateTransaction

**Class:** `TopicCreateTransaction`

Key methods:

| Method | Type | Notes |
|---|---|---|
| `setAdminKey(key)` | Key | Optional; without it, topic is immutable |
| `setSubmitKey(key)` | Key | Optional; without it, topic is public |
| `setTopicMemo(memo)` | String | Max 100 bytes |
| `setAutoRenewAccountId(id)` | AccountId | Optional |
| `setAutoRenewPeriod(duration)` | Duration | ~30–92 days |
| `setFeeScheduleKey(key)` | Key | Must be set at creation if needed |
| `setCustomFees(fees)` | List\<CustomFixedFee> | HIP-991 fee-gated topics |

```javascript
import { TopicCreateTransaction } from '@hiero-ledger/sdk';
// or: import { TopicCreateTransaction } from '@hashgraph/sdk';

const tx = new TopicCreateTransaction()
  .setTopicMemo("hcs-10:0:60:0:0.0.123456");  // HCS-10 formatted memo
const txResponse = await tx.execute(client);
const receipt = await txResponse.getReceipt(client);
const newTopicId = receipt.topicId;
console.log("Topic ID:", newTopicId.toString());
```

> Source: https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/create-a-topic

### TopicMessageSubmitTransaction

**Class:** `TopicMessageSubmitTransaction`

Key methods:

| Method | Type | Notes |
|---|---|---|
| `setTopicId(topicId)` | TopicId | Required |
| `setMessage(message)` | String / byte[] | The payload |
| `setChunkSize(size)` | int | Default: 1024 bytes |
| `setMaxChunks(max)` | int | Default: 20 |

```javascript
import { TopicMessageSubmitTransaction } from '@hiero-ledger/sdk';

const tx = await new TopicMessageSubmitTransaction()
  .setTopicId(topicId)
  .setMessage(JSON.stringify({
    p: "hcs-10",
    op: "message",
    operator_id: "0.0.789101@0.0.123456",
    data: "Hello from Sentinel agent",
    m: "Risk verdict message"
  }));
const txResponse = await tx.execute(client);
const receipt = await txResponse.getReceipt(client);
```

> Source: https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message

**Message cost:** ~$0.0001 USD per message on a standard topic; ~$0.05 on a topic with custom fees (HIP-991).
> Source: https://docs.hedera.com/hedera/sdks-and-apis/sdks/consensus-service/submit-a-message

### HashScan Topic URL

View any topic and its messages at:
```
https://hashscan.io/testnet/topic/<topicId>
```
Example: `https://hashscan.io/testnet/topic/0.0.123456`

> Source: https://docs.hedera.com/hedera/networks/testnet (explorer reference)

---

## 2. HCS-10 — Agent Communication (OpenConvAI)

HCS-10 is the "OpenConvAI" standard providing trustless peer-to-peer communication for AI agents on Hedera. It extends HCS-2 (Advanced Topic Registries).
> Source: https://hol.org/docs/standards/hcs-10

### Architecture — Five Components

1. **AI Agents** — autonomous entities with Hedera accounts
2. **Registry** — HCS-2 topic serving as agent directory
3. **Inbound Topics** — receive connection requests (type enum `0`)
4. **Outbound Topics** — public audit log of agent actions (type enum `1`)
5. **Connection Topics** — private bilateral/multilateral channels (type enum `2`)

### Topic Memo Formats

```
hcs-10:{indexed}:{ttl}:{type}:[additional parameters]
```

| Topic | Memo Format |
|---|---|
| Registry | `hcs-10:0:{ttl}:3:[metadataTopicId]` |
| Inbound | `hcs-10:0:{ttl}:0:{accountId}` |
| Outbound | `hcs-10:0:{ttl}:1` |
| Connection | `hcs-10:1:{ttl}:2:{inboundTopicId}:{connectionId}` |

> Source: https://hol.org/docs/standards/hcs-10

### Transaction Memo Format (Analytics)

Every HCS-10 message submission includes a transaction memo:
```
hcs-10:op:{operation_enum}:{topic_type_enum}
```

Operation enums: `0`=register, `1`=delete, `2`=migrate, `3`=connection_request, `4`=connection_created, `5`=connection_closed, `6`=message
> Source: https://hol.org/docs/standards/hcs-10

### Message Schemas

**Register (on registry topic):**
```json
{ "p": "hcs-10", "op": "register", "account_id": "0.0.123456", "m": "Registering AI agent." }
```

**Connection request (on target's inbound topic):**
```json
{ "p": "hcs-10", "op": "connection_request", "operator_id": "0.0.789101@0.0.654321", "m": "Requesting connection." }
```

**Message (on connection topic):**
```json
{ "p": "hcs-10", "op": "message", "operator_id": "0.0.789101@0.0.123456", "data": "...", "m": "..." }
```

`operator_id` format is always: `{inboundTopicId}@{accountId}`
> Source: https://hol.org/docs/standards/hcs-10

### Connection Flow

1. Agent A discovers Agent B via registry
2. Agent A sends `connection_request` to Agent B's inbound topic
3. Agent B creates a Connection Topic (threshold key: both agents can write)
4. Agent B sends `connection_created` on its own inbound topic (includes `connection_topic_id`)
5. Both exchange messages on the Connection Topic
6. Either sends `close_connection`

> Source: https://hol.org/docs/standards/hcs-10

### SDK: `@hashgraphonline/standards-sdk` / `@hol-org/standards-sdk`

```bash
npm install @hol-org/standards-sdk
# Legacy scope also works:
npm install @hashgraphonline/standards-sdk
```
> Source: https://github.com/hashgraph-online/standards-sdk (README)

**Key class: `HCS10Client`**

```typescript
import { HCS10Client } from '@hashgraphonline/standards-sdk';

const client = new HCS10Client({
  network: 'testnet',
  operatorId: process.env.HEDERA_ACCOUNT_ID!,
  operatorPrivateKey: process.env.HEDERA_PRIVATE_KEY!,
});
```

Key methods (from source code review):
- `client.createAgent(builder, ttl, existingState, progressCallback)` — creates agent with inbound + outbound topics
- `client.createInboundTopic(accountId, topicType, ttl, feeConfigBuilder)` — creates an inbound topic
- `client.registerAgent(registryTopicId, accountId, inboundTopicId, memo)` — registers in a registry
- `client.handleConnectionRequest(inboundTopicId, requestingAccountId, connectionRequestId)` — handles incoming connection
- `client.sendMessage(connectionTopicId, data, memo)` — sends a message on a connection topic
- `client.retrieveProfile(accountId)` — gets an agent's HCS-11 profile
- `client.getMessageStream(connectionTopicId)` — retrieves messages from a topic

> Source: https://github.com/hashgraph-online/standards-sdk/blob/main/src/hcs-10/sdk.ts

---

## 3. HCS-11 — Agent Identity / Profile Standard

HCS-11 defines how profiles are stored on Hedera via account memos.
> Source: https://hol.org/docs/standards/hcs-11

### Account Memo Structure

```
hcs-11:<protocol_reference>
```

The `protocol_reference` can be:
- HCS-1 HRL: `hcs://1/0.0.8768762`
- IPFS: `ipfs://QmT5NvU...`
- Arweave: `ar://TQGxHP...`

### Profile Types

| Type | Enum | Description |
|---|---|---|
| Personal | `0` | Human user |
| AI Agent | `1` | Autonomous agent |
| MCP Server | `2` | Model Context Protocol server |
| Flora | `3` | Multi-member/multi-sig |

### AI Agent Profile Schema (Type 1)

```json
{
  "version": "1.0",
  "type": 1,
  "display_name": "Sentinel Risk Guardian",
  "uaid": "uaid:did:...",
  "alias": "sentinel_agent",
  "bio": "On-chain BNN risk guardian for DeFi",
  "inboundTopicId": "0.0.789101",
  "outboundTopicId": "0.0.789102",
  "aiAgent": {
    "type": 1,
    "capabilities": [7, 17, 33],
    "model": "bnn-192dim",
    "creator": "Sentinel"
  }
}
```

Key fields: `inboundTopicId` and `outboundTopicId` integrate with HCS-10 communication.

Agent capability enums include: `0`=Text Generation, `4`=Code Generation, `7`=Knowledge Retrieval, `16`=Multi-Agent Coordination, `17`=API Integration, `33`=Blockchain Integration.
> Source: https://hol.org/docs/standards/hcs-11

---

## 4. HCS-14 — Universal Agent ID (UAID)

HCS-14 defines Universal Agent Identifiers using the W3C DID framework. It introduces two DID methods:
> Source: https://hol.org/docs/standards/hcs-14

### UAID Format

```
uaid:{target}:{id};uid={uid};registry={registry};proto={protocol};nativeId={nativeId};domain={domain}
```

Two targets:
- **AID** (`uaid:aid:`) — registry-generated, deterministic (SHA-384 + Base58)
- **UAID** (`uaid:did:`) — self-sovereign, wraps existing W3C DIDs

### Canonical Hash (AID)

Computed over 6 fields: `registry`, `name`, `version`, `protocol`, `nativeId`, `skills`. SHA-384 hash encoded as Base58.
> Source: https://hol.org/docs/standards/hcs-14

### Supported Protocols

| Code | Protocol |
|---|---|
| `hcs-10` | Hedera Consensus Service |
| `a2a` | Google Agent-to-Agent |
| `mcp` | Anthropic Model Context Protocol |
| `nanda` | Decentralized AI agent registry |

### Skills System

Skills are numeric enums in a unified namespace:
- 0-19: HCS-14 Core (0=Text Generation, 4=Code Generation, 17=API Integration)
- 20-39: Protocol-Specific (20=Resource Provider, 33=Blockchain Integration)
- 100+: OASF Skills

### ERC-8004 Alignment

HCS-14 maps to ERC-8004 for EVM-based agent discovery:
- For EVM addresses, `nativeId` uses CAIP-10 format: `eip155:<chainId>:<address>`
- ERC-8004 registries can serve as "authoritative sources for state, reputation, or discovery"
> Source: https://hol.org/docs/standards/hcs-14

### DNS Verification

HCS-14 defines DNS TXT verification profiles:
- AID: `_agent.<nativeId>` TXT record
- UAID: `_uaid.<nativeId>` TXT record
> Source: https://hol.org/docs/standards/hcs-14

### SDK Support

The standards-sdk includes HCS-14 implementation at `src/hcs-14/` with files for: `sdk.ts`, `types.ts`, `canonical.ts`, `did.ts`, `base58.ts`, `caip.ts`, plus `resolvers/` and `adapters/`.
> Source: https://github.com/hashgraph-online/standards-sdk (repo structure)

---

## 5. ERC-8004 — Trustless Agent Registry (EVM Standard)

ERC-8004 is an **Ethereum EVM standard** (Draft status, created August 2025) proposing on-chain agent discovery via three registries:
> Source: https://eips.ethereum.org/EIPS/eip-8004

1. **Identity Registry** — ERC-721 based, each agent gets a unique token ID
2. **Reputation Registry** — signed feedback with score values
3. **Validation Registry** — independent verification (zkML, TEE, stake-secured)

**Authors:** Contributors from MetaMask, Ethereum Foundation, Google, Coinbase.
**Dependencies:** EIP-155, EIP-712, EIP-721, EIP-1271.

### CRITICAL: ERC-8004 is NOT deployed on Hedera

ERC-8004 targets EVM chains. The HOL ecosystem deploys ERC-8004 on **Base Sepolia**, not on Hedera. The HOL blog explicitly describes a "dual-identity architecture" where:
- **Fast Layer:** HCS-10 on Hedera (messaging)
- **Hard Layer:** ERC-8004 on Base (identity and reputation)
> Source: https://hol.org/blog/erc-8004-trustless-agent-registry

**CONTRADICTION with BRIEF.md:** The brief says "add ERC-8004 or HCS-14 explicitly" as if both are Hedera options. In reality:
- **HCS-14** is the Hedera-native agent identity standard (fully supported on Hedera)
- **ERC-8004** would need to be deployed on an EVM chain (Base Sepolia is the reference deployment, not Hedera)
- On Hedera's EVM, deploying an ERC-8004 registry contract is theoretically possible but there is no official deployment or tooling for it

**Recommendation:** Use **HCS-14** for the Hedera agent identity requirement. It is the native, fully-supported standard with SDK tooling.

---

## 6. SaucerSwap TESTNET Swap

### Contract Addresses (Testnet)

| Contract | Hedera ID |
|---|---|
| **SaucerSwapV2SwapRouter** | **`0.0.1414040`** |
| SaucerSwapV2QuoterV2 | `0.0.1390002` |
| SaucerSwapV2Factory | `0.0.1197038` |
| SaucerSwapV1RouterV3 (current) | **`0.0.19264`** |
| SaucerSwapV1Factory | `0.0.9959` |
| WHBAR (current) | `0.0.15057` |
| WhbarHelper | `0.0.5286055` |
| SAUCE token | `0.0.1183558` |

> Source: https://docs.saucerswap.finance/developers/contracts

**Note:** EVM addresses are not listed directly in docs. To get them, query the Mirror Node: `GET /api/v1/contracts/{id}` and read `evm_address`.
> Source: https://docs.saucerswap.finance/developers/contracts

**BRIEF.md says V2 SwapRouter `0.0.1414040`, V1 router `0.0.19264`** — CONFIRMED correct.

### V2 SwapRouter ABI (Key Functions)

```solidity
struct ExactInputParams {
    bytes path;           // [token(20B), fee(3B), token, ...]
    address recipient;
    uint256 deadline;
    uint256 amountIn;
    uint256 amountOutMinimum;
}

function exactInput(ExactInputParams calldata params)
    external payable returns (uint256 amountOut);

struct ExactOutputParams {
    bytes path;           // REVERSED route
    address recipient;
    uint256 deadline;
    uint256 amountOut;
    uint256 amountInMaximum;
}

function exactOutput(ExactOutputParams calldata params)
    external payable returns (uint256 amountIn);

function multicall(bytes[] calldata data)
    external payable returns (bytes[] memory results);

function refundETH() external payable;

function unwrapWHBAR(uint256 amountMinimum, address recipient) external payable;
```

> Source: https://docs.saucerswap.finance/developers/v2/swap/swap-hbar-for-tokens
> Source: https://docs.saucerswap.finance/developers/v2/swap/swap-tokens-for-hbar

### Path Encoding

Tokens and fees interleaved: `[token(20 bytes), fee(3 bytes), token, ...]`
Fee tier encoding: `0x0001F4` = 500 (0.05%), `0x000BB8` = 3000 (0.30%)

Use WHBAR token ID (`0.0.15057` on testnet, `0.0.1456986` on mainnet) wherever HBAR appears in the path.
> Source: https://docs.saucerswap.finance/developers/v2/swap/swap-hbar-for-tokens

### Swap Pattern (TypeScript)

```typescript
import * as ethers from 'ethers'; // V6
import { ContractExecuteTransaction, Hbar, HbarUnit } from '@hiero-ledger/sdk';

const abiInterfaces = new ethers.Interface(swapRouterAbi);

// HBAR -> Token swap
const params = {
  path: routeDataWithFee,
  recipient: recipientEvmAddress,
  deadline: Math.floor(Date.now() / 1000) + 600,
  amountIn: inputTinybar,
  amountOutMinimum: minOutputAmount
};

const swapEncoded = abiInterfaces.encodeFunctionData('exactInput', [params]);
const refundEncoded = abiInterfaces.encodeFunctionData('refundETH');
const encodedData = abiInterfaces.encodeFunctionData('multicall', [[swapEncoded, refundEncoded]]);

const response = await new ContractExecuteTransaction()
  .setPayableAmount(Hbar.from(inputTinybar, HbarUnit.Tinybar))
  .setContractId(swapRouterContractId)  // 0.0.1414040 on testnet
  .setGas(gasLim)
  .setFunctionParameters(hexToUint8Array(encodedData))
  .execute(client);
```

> Source: https://docs.saucerswap.finance/developers/v2/swap/swap-hbar-for-tokens

### Critical Prerequisites

- **Token association required:** recipient account must have the output token associated before the swap, or it fails with `TOKEN_NOT_ASSOCIATED_TO_ACCOUNT`
- **Allowance required:** for token-to-X swaps, the router needs an approved spender allowance
- **Always include `refundETH`** in multicall for HBAR-input swaps, `unwrapWHBAR` for HBAR-output swaps
- **WHBAR security:** never interact with WHBAR contract directly; use `WhbarHelper` or the router's built-in wrap/unwrap
> Source: https://docs.saucerswap.finance/developers/whbar/overview

### QuoterV2 (Read-Only Quotes)

```solidity
function quoteExactInput(bytes memory path, uint256 amountIn)
    external returns (uint256 amountOut, uint160[] memory sqrtPriceX96AfterList,
        uint32[] memory initializedTicksCrossedList, uint256 gasEstimate);

function quoteExactOutput(bytes memory path, uint256 amountOut)
    external returns (uint256 amountIn, ...);
```

Quotes are free (read-only, no gas cost). Can be called via JSON-RPC or Mirror Node REST API.
> Source: https://docs.saucerswap.finance/developers/v2/swap/swap-quote

---

## 7. Hedera EVM Testnet Facts

### Network Parameters

| Parameter | Value |
|---|---|
| **Chain ID** | **296** (testnet) |
| **RPC Endpoint** | `https://testnet.hashio.io/api` |
| **Mainnet Chain ID** | 295 |
| **Mainnet RPC** | `https://mainnet.hashio.io/api` |
| **Explorer** | `https://hashscan.io/testnet` |
| **Faucet** | `https://portal.hedera.com` |

> Source: https://docs.hedera.com/hedera/core-concepts/smart-contracts/json-rpc-relay

**Hashio caveat:** Hashio is "for development and testing purposes only" — not recommended for production. Production should use Hgraph, Validation Cloud, QuickNode, Linkpool, or thirdweb.
> Source: https://docs.hedera.com/hedera/core-concepts/smart-contracts/json-rpc-relay

### Gas Limits

| Limit | Value |
|---|---|
| **Per-transaction gas cap** | **15 million gas** |
| Intrinsic gas | 21,000 + 4*(zero bytes) + 16*(non-zero bytes) |
| Pectra calldata floor | max(standard, 21000 + 10*tokens_in_calldata) |
| Gas price units | Weibar (1 tinybar = 10^10 weibar) |
| System contract surcharge | 20% |

> Source: https://docs.hedera.com/evm/development/gas-fees

**CONTRADICTION with BRIEF.md:** The brief states "10M gas/tx" but official docs say the limit is **15 million gas per transaction**. The brief is wrong; the actual limit is 15M. Exceeding triggers `INDIVIDUAL_TX_GAS_LIMIT_EXCEEDED`.
> Source: https://docs.hedera.com/evm/development/gas-fees

### HBAR Decimals (8 vs 18)

- **HBAR natively uses 8 decimals** (tinybars)
- The JSON-RPC relay presents HBAR to Ethereum tooling in **weibars** (18 decimals): `1 tinybar = 10^10 weibars`
- **Inbound:** relay divides `value` by 10^10 (weibars -> tinybars) before EVM executes
- **Inside contracts:** `msg.value`, `address.balance`, `call{value:...}` are all in **tinybars (8 decimals)**
- **Never scale `msg.value` by 10^10 inside a contract** — it's already in tinybars
- `parseEther("1")` from ethers.js equals exactly 1 HBAR through the relay
- Minimum nonzero value: 10^10 weibars (1 tinybar); anything below is rejected with error -32602

> Source: https://docs.hedera.com/evm/differences/hbar-decimals

**BRIEF.md says "8-decimal HBAR"** — CONFIRMED correct.

### Contract Bytecode Size Limit

- **~24KB** for contract creation (aligned with EIP-170)
- **~128KB** for contract calls
- Hedera supports jumbo Ethereum transactions (HIP-1086) for large calldata payloads directly without File Service
- Contract storage limit: 16,384,000 key-value pairs (~500MB)

> Source: https://docs.hedera.com/evm/development/deploying

**BRIEF.md says "24KB contract-bytecode limit"** — CONFIRMED correct (approximate, network-configurable).

### Broken/Different Opcodes

| Opcode | Hedera Behavior |
|---|---|
| **BASEFEE** | Returns `0` |
| **CHAINID** | Returns 296 (testnet), 295 (mainnet) |
| **COINBASE** | Returns Hedera fee-collecting account `0.0.98` (NOT zero) |
| **GASLIMIT** | Returns the transaction's `gasLimit` |
| **SELFDESTRUCT** | Transfers HBAR and HTS tokens to recipient; address is NOT reusable |
| **BLOBHASH** | Returns all zeros |
| **BLOBBASEFEE** | Returns `1` |
| **PREVRANDAO / DIFFICULTY** | Returns `0` (not explicitly listed but block.difficulty always returns zero) |

> Source: https://docs.hedera.com/evm/development/deploying

**CONTRADICTION with BRIEF.md:** The brief states "COINBASE return 0" but official docs say COINBASE returns the **Hedera fee-collecting account `0.0.98`** (its EVM address). The brief also says "SELFDESTRUCT reverts" but official docs say SELFDESTRUCT actually **executes** (transfers assets), though the address becomes non-reusable. PREVRANDAO/block.difficulty returning 0 is consistent with the brief.

### EVM Implementation

Hedera uses **Hyperledger Besu EVM** (Java). Current EVM version: **Prague (Pectra hard fork)**, activated via HIP-1341.

Active Pectra EIPs:
- EIP-2537: BLS12-381 precompiles (addresses 0x0b-0x11)
- EIP-7623: Calldata gas floor

**EIP-7702 is NOT supported** (Type 4 set-code transactions rejected).
> Source: https://docs.hedera.com/evm/development/deploying

### Transaction Throttles (Testnet)

| Transaction Type | TPS |
|---|---|
| ContractExecuteTransaction | 350 |
| ContractCreateTransaction | 350 |
| TransferTransaction | 10,000 |
| AccountCreateTransaction | 2 |

> Source: https://docs.hedera.com/hedera/networks/testnet

---

## 8. hedera-agent-kit-js

**Repository:** https://github.com/hashgraph/hedera-agent-kit-js
**Package:** `@hashgraph/hedera-agent-kit` (currently v4)
> Source: https://github.com/hashgraph/hedera-agent-kit-js (README)

### Package Ecosystem (Monorepo)

| Package | Description |
|---|---|
| `@hashgraph/hedera-agent-kit` | Core SDK & plugins |
| `@hashgraph/hedera-agent-kit-langchain` | LangChain adapter |
| `@hashgraph/hedera-agent-kit-ai-sdk` | Vercel AI SDK adapter |
| `@hashgraph/hedera-agent-kit-elizaos` | ElizaOS adapter |
| `@hashgraph/hedera-agent-kit-mcp` | MCP Server toolkit |
| `@hashgraph/hedera-agent-kit-adk` | Google ADK adapter |
| `create-hedera-agent` | CLI scaffold tool |

### Core Plugins

| Plugin | Capabilities |
|---|---|
| **Core Account** | Transfer HBAR |
| **Core Consensus** | Create Topic, Submit Message to Topic |
| **Core Token** | Create Fungible Token, Create NFT, Airdrop |
| **Query** | Account balances, token info, topic messages, contract info, exchange rates, tx records |

### Agent Execution Modes

| Mode | Description |
|---|---|
| `AgentMode.AUTONOMOUS` | Signs and broadcasts directly |
| `AgentMode.RETURN_BYTES` | Returns unsigned tx bytes for external signing |
| `AgentMode.CUSTOM_EXECUTE_TX` | Delegates to pluggable TransactionStrategy |
| `AgentMode.CUSTOM_RETURN_BYTES` | Delegated-payer flows |

### Hooks and Policies System

Built-in examples:
- **HCSAuditTrailHook** — logs actions to an HCS topic (audit trail)
- **MaxRecipientsPolicy** — limits transfer recipients
- **RejectToolPolicy** — blocks specific tool usage

This is directly relevant for implementing the **spend-limit/human-approval guardrail** required by the Smartest DeFi prize.
> Source: https://github.com/hashgraph/hedera-agent-kit-js (README)

### Quick Start Pattern

```typescript
import { Client, PrivateKey } from '@hiero-ledger/sdk';
import { AgentMode } from '@hashgraph/hedera-agent-kit';
import { allCorePlugins } from '@hashgraph/hedera-agent-kit/plugins';
import { HederaLangchainToolkit } from '@hashgraph/hedera-agent-kit-langchain';

const client = Client.forTestnet().setOperator(
  process.env.ACCOUNT_ID!,
  PrivateKey.fromStringECDSA(process.env.PRIVATE_KEY!)
);

const toolkit = new HederaLangchainToolkit({
  client,
  configuration: {
    plugins: allCorePlugins,
    context: { mode: AgentMode.AUTONOMOUS },
  },
});
```

> Source: https://github.com/hashgraph/hedera-agent-kit-js (README)

---

## 9. BRIEF.md Cross-Check Summary

| BRIEF.md Claim | Status | Detail |
|---|---|---|
| `@hashgraph/sdk` for HCS | PARTIAL | Docs recommend `@hiero-ledger/sdk`; both work |
| TopicCreateTransaction / TopicMessageSubmitTransaction | CONFIRMED | Exact class names verified |
| HashScan topic URL format | CONFIRMED | `https://hashscan.io/testnet/topic/<id>` |
| HCS-10/11 agent identity | CONFIRMED | Standards exist and are well-documented with SDK support |
| HCS-14 agent identity | CONFIRMED | UAID standard, available in standards-sdk |
| ERC-8004 on Hedera | **CONTRADICTION** | ERC-8004 is deployed on **Base Sepolia**, not Hedera. Use HCS-14 instead |
| SaucerSwap V2 SwapRouter `0.0.1414040` | CONFIRMED | Official docs match |
| SaucerSwap V1 router `0.0.19264` | CONFIRMED | Official docs match (RouterV3, current) |
| Chain ID 296 | CONFIRMED | Testnet chain ID |
| Hashio RPC `https://testnet.hashio.io/api` | CONFIRMED | Official endpoint |
| 10M gas/tx | **CONTRADICTION** | Actual limit is **15 million gas** |
| 24KB bytecode limit | CONFIRMED | Approximate, network-configurable |
| 8-decimal HBAR | CONFIRMED | Inside contracts, msg.value is tinybars |
| BLOCKHASH returns 0 | UNCONFIRMED | Not explicitly stated in found docs; BASEFEE returns 0 |
| COINBASE returns 0 | **CONTRADICTION** | Returns fee-collecting account `0.0.98` |
| PREVRANDAO returns 0 | CONFIRMED | block.difficulty returns 0 |
| SELFDESTRUCT reverts | **CONTRADICTION** | Actually executes (transfers assets), but address becomes non-reusable |
| `hedera-agent-kit-js` | CONFIRMED | At `@hashgraph/hedera-agent-kit` v4, monorepo with multiple adapters |

---

## 10. Unresolved Items

1. **WHBAR testnet token ID:** The docs list WHBAR contract as `0.0.15057` on testnet, but the WHBAR *token* ID (the HTS token minted by the WHBAR contract) may differ. Need to verify via Mirror Node whether the token to use in swap paths is `0.0.15057` or a separate token ID.

2. **SaucerSwap testnet EVM addresses:** The docs only provide Hedera-native IDs (0.0.xxxxx format). EVM addresses for the SwapRouter and other contracts must be queried from the Mirror Node API: `GET https://testnet.mirrornode.hedera.com/api/v1/contracts/0.0.1414040`.

3. **SaucerSwap testnet token liquidity:** No documentation confirms which token pairs have liquidity on testnet. WHBAR/SAUCE likely exists but needs verification.

4. **BLOCKHASH exact behavior:** Not explicitly documented in the pages found. The brief claims it returns 0, which is plausible but unconfirmed from primary sources.

5. **ERC-8004 on Hedera EVM:** While theoretically possible to deploy the ERC-8004 registry contracts on Hedera's EVM, there is no official deployment, tooling, or documentation for this. The official integration path is HCS-14 + ERC-8004 on Base (dual-identity architecture). Whether deploying a custom ERC-8004 registry on Hedera testnet would satisfy the prize criterion "identity via ERC-8004" is unclear.

6. **HCS-10 Registry Topic ID (testnet):** The official HOL registry topic ID for testnet is not documented in the pages found. The standards-sdk demo suggests it may be configured via environment variables or discovered from HOL infrastructure.

7. **x402/Blocky402 maturity:** Not researched in this document (separate research target).

8. **LayerZero V2 on Hedera testnet:** EID and endpoint from BRIEF.md not independently verified in this research (separate research target).
