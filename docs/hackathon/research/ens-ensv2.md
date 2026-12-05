# ENSv2 for AI Agents — Research Notes

> All facts are cited to official sources. Anything unconfirmed is under "Unresolved" at the end.

---

## 1. ENSIP-25: AI Agent Registry ENS Name Verification

**Status:** Draft | Created: October 2, 2025
**Source:** https://docs.ens.domains/ensip/25

### Purpose
Standardizes verification of the association between an ENS name and an AI agent identity registered in an on-chain registry (e.g., ERC-8004) using parameterized text records.

### Text Record Key
```
agent-registration[<registry>][<agentId>]
```
- `<registry>` — ERC-7930 interoperable address of the registry contract (hex string, `0x`-prefixed)
- `<agentId>` — registry-defined agent identifier; MUST NOT contain `[` or `]`
- The pair `(registry, agentId)` must uniquely identify one agent.

**Source:** https://docs.ens.domains/ensip/25

### Value Format
- Must be a **non-empty string** (recommended: `"1"`)
- Value has "no semantic meaning" — only **presence** of a non-empty value constitutes attestation
- Clients "MUST NOT depend on the specific value beyond it being non-empty"

**Source:** https://docs.ens.domains/ensip/25

### Resolver Method
No new resolver methods introduced. Uses standard ENSIP-5 `text(bytes32 node, string key)` resolution.

**Interface ID (ENSIP-5):** `0x59d1d43c`
**Source:** https://docs.ens.domains/ensip/5

### Verification Flow
1. Retrieve claimed ENS name, agent ID, and registry address from registry entry
2. Construct text record key using template above
3. Resolve that text record on the claimed ENS name
4. Non-empty result = verified; missing/empty = verification MUST fail

### ERC-7930 Encoding Example
Registry on mainnet `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`:
```
ERC-7930: 0x000100000101148004a169fb4a3325136eb29fa0ceb6d2e539a432
Key for agent 167: agent-registration[0x000100000101148004a169fb4a3325136eb29fa0ceb6d2e539a432][167]
```

**Source:** https://docs.ens.domains/ensip/25

---

## 2. ENSIP-26: Agent Text Records

**Status:** Draft | Created: May 17, 2025
**Source:** https://docs.ens.domains/ensip/26

### Purpose
Extends ENSIP-5 to standardize text record keys for AI agent identity, context, and interface discovery.

### Text Record Keys

| Key | Format | Description |
|-----|--------|-------------|
| `agent-context` | Any format (plain text, Markdown, YAML, JSON) | Entry point describing the agent; may reference registries or endpoints |
| `agent-endpoint[mcp]` | Valid URL (`https://`, `http://`, `ipfs://`) | Model Context Protocol endpoint |
| `agent-endpoint[a2a]` | Valid URL | Agent-to-Agent Protocol endpoint |
| `agent-endpoint[web]` | Valid URL | Human-facing URL or web interface |

**Source:** https://docs.ens.domains/ensip/26

### Resolver Method
Inherited from ENSIP-5:
```solidity
text(bytes32 node, string key) returns (string)
```
No new resolver interface required.

**Source:** https://docs.ens.domains/ensip/26

### Resolution Algorithm
1. Call `text(namehash, "agent-context")` — load and parse context record
2. Context may reference ENSIP-25 registries or `agent-endpoint` records
3. Optionally resolve `agent-endpoint[mcp]`, `agent-endpoint[a2a]`, `agent-endpoint[web]`

### Example Records
| Key | Value |
|-----|-------|
| `agent-context` | Markdown describing agent capabilities |
| `agent-endpoint[mcp]` | `https://sentinel.mcp.example.com` |
| `agent-endpoint[a2a]` | `https://sentinel.a2a.example.com` |
| `agent-endpoint[web]` | `https://sentinel.example.com` |

---

## 3. ENSIP-28: ENS Name Owned Accounts

**Status:** Published
**Source:** https://docs.ens.domains/ensip/28

### Purpose
Allows an ENS name to associate multiple accounts per chain with mutual EIP-712 consent verification.

### Record Keys

| Key | Type | Format |
|-----|------|--------|
| `accounts[<chain-id>]` | Data record (ENSIP-24) | `abi.encode(address account1, address account2, ...)` |
| `accounts-chains` | Data record (ENSIP-24) | `abi.encode(uint256 chainId1, uint256 chainId2, ...)` |
| `accounts[<chain-id>][<account>]` | Data record (ENSIP-24) | `abi.encode(uint256 expiresAt, bytes signature)` |

- `<chain-id>` = EVM chain ID, unsigned base-10, no leading zeros
- `<account>` = `0x` + lowercase hex of address bytes

**Source:** https://docs.ens.domains/ensip/28

### EIP-712 Consent Message

**Domain:**
```
name:    "ENS Name Owned Accounts"
version: "1"
chainId: <chain the name's records are on>
```
No `verifyingContract` field — proofs survive resolver migrations.

**Struct:**
```solidity
struct Consent {
    bytes32 node;           // namehash of the listing ENS name
    uint256 accountChainId; // chain the listed account is on
    address account;        // the listed account
    uint256 expiresAt;      // must match record's expiresAt
}
```

**Source:** https://docs.ens.domains/ensip/28

### Type Hashes
- **Consent type hash:** `0x8dff32c14409d396587044aa7663b77f60b1d374ec13710f3f0acdc3a810a94d`
- **Domain type hash:** `0xc2f8787176b8ac6bf7215b4adcc1e069bf4ab82d9ab1df05a57a91d425935b6e`

### Domain Separators
| Chain | chainId | Domain Separator |
|---|---|---|
| Ethereum Mainnet | 1 | `0xefbd5fd6831eeaf1b039217878898cb25c5afb12a1789321e1e4b870d56bdab0` |
| Sepolia | 11155111 | `0x0e8de794261382cbb6e04b05bebc36d7e32e3461ee7f992d81fb7236a1419cd6` |

**Source:** https://docs.ens.domains/ensip/28

### Verification Rules
- `expiresAt` must be **non-zero**; proof invalid at or after this timestamp
- Proof valid for at most **two years** prior to `expiresAt`
- Signature validation: code on account? -> ERC-1271 `isValidSignature`; no code -> `ecrecover`
- Failure of one account must not affect others

### Hedera Wallets in ENSIP-28
To list Hedera wallets, use:
- `accounts[296]` for Hedera testnet (chain ID 296)
- `accounts[295]` for Hedera mainnet (chain ID 295)

Each account needs a signed EIP-712 `Consent` with `accountChainId: 296` (or 295). The `chainId` in the EIP-712 domain is the chain where the ENS records live (Sepolia = 11155111, or Mainnet = 1).

**Important:** ENSIP-28 says "Clients MUST NOT display the ENS name in place of the account address" and "SHOULD NOT send funds to an owned account" — these are association records, not payment addresses.

**Source:** https://docs.ens.domains/ensip/28

---

## 4. ENSIP-31: Payment Preferences

**Status:** Published
**Source:** https://docs.ens.domains/ensip/31

### Purpose
Allows an ENS name to publish accepted payment assets and preferred chains per asset.

### Record Key
```
payment-preference
```
Stored as an **ENSIP-24 data record** (not a text record).

**Source:** https://docs.ens.domains/ensip/31

### Value Format
Zero or more ERC-7930 entries **directly concatenated** (no delimiters):
```
E1 || E2 || ... || En
```
- Earlier entries for the same asset = higher chain preference
- Order does NOT express preference between different assets
- Clients MUST ignore entire record if any entry is malformed

**Source:** https://docs.ens.domains/ensip/31

### ERC-7930 Binary Format (Interoperable Addresses v1)

**Source:** https://eips.ethereum.org/EIPS/eip-7930

```
Version (2B) || ChainType (2B) || ChainRefLen (1B) || ChainRef (var) || AddrLen (1B) || Address (var)
```

| Field | Size | Description |
|---|---|---|
| Version | 2 bytes | `0x0001` for v1 |
| ChainType | 2 bytes | CASA namespace: `0x0000` = EVM (EIP-155) |
| ChainRefLen | 1 byte | Length of chain reference in bytes |
| ChainRef | Variable | Big-endian minimal chain ID |
| AddrLen | 1 byte | `0x14` = 20 bytes for EVM, `0x00` = native asset only |
| Address | Variable | Raw address bytes |

**EIP-155/EVM ChainType = `0x0000`**
**Source:** https://namespaces.chainagnostic.org/eip155/caip350

### Concrete Encoding Examples

**Native ETH on Ethereum Mainnet:**
```
0x 0001 0000 01 01 00
   ver  type len ref len(=0, native)
= 0x00010000010100  (7 bytes)
```

**USDC on Ethereum (contract `0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48`):**
```
0x 0001 0000 01 01 14 a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48
= 0x00010000010114a0b86991c6218b36c1d19d4a2e9eb0ce3606eb48  (27 bytes)
```

**Source:** https://docs.ens.domains/ensip/31

### Hedera Encoding in ERC-7930

Hedera EVM chain IDs:
- Mainnet: **295** = `0x0127` (2 bytes)
- Testnet: **296** = `0x0128` (2 bytes)

**Native HBAR on Hedera Testnet:**
```
0x 0001 0000 02 0128 00
   ver  type len ref  len(=0, native)
= 0x000100000201280  (8 bytes)
Full hex: 0x00010000020128 00
```

**Native HBAR on Hedera Mainnet:**
```
0x 0001 0000 02 0127 00
= 0x0001000002012700  (8 bytes)
```

**An EVM token on Hedera Testnet (20-byte address):**
```
0x 0001 0000 02 0128 14 <20-byte-address>
```

**CRITICAL NOTE:** Hedera has its own CAIP namespace (`hedera`) distinct from EIP-155, but it does NOT have a CAIP-350 profile. Since Hedera's EVM layer uses standard EVM chain IDs (295/296) and 20-byte addresses, the EIP-155 ChainType `0x0000` with these chain IDs is the pragmatic encoding path for ENSIP-31. This is consistent with how ENSIP-19 handles Hedera addresses (using `coinType = chainId | 0x80000000`).

**Source (CAIP-350 status):** https://namespaces.chainagnostic.org (Hedera has no CAIP-350 entry)
**Source (ERC-7930):** https://eips.ethereum.org/EIPS/eip-7930
**Source (ENSIP-19 coin types):** https://docs.ens.domains/ensip/19

### ENSIP-19 Coin Types for Hedera Address Records
| Network | Chain ID | Coin Type | Formula |
|---|---|---|---|
| Hedera Mainnet | 295 | `0x80000127` | `295 \| 0x80000000` |
| Hedera Testnet | 296 | `0x80000128` | `296 \| 0x80000000` |
| Sepolia | 11155111 | `0x80AA36A7` | `11155111 \| 0x80000000` |

To set a Hedera address on an ENS name:
```solidity
setAddress(dnsName, 0x80000127, hederaAddressBytes) // mainnet
setAddress(dnsName, 0x80000128, hederaAddressBytes) // testnet
```

**Source:** https://docs.ens.domains/ensip/19

---

## 5. ENSv2 Enhanced Access Control (EAC)

**Source:** https://docs.ens.domains/ensv2/enhanced-access-control

### Overview
Role-based permission system replacing ENSv1 fuses. Supports up to `2^256` independent resources, 64 roles per resource (32 regular + 32 admin), and up to 15 holders per role.

### Core Concepts
- **Resources:** Any `uint256` identifier (labelhash for registry, namehash + record type for resolver)
- **ROOT_RESOURCE = `0x0`:** Contract-wide master key; roles here apply to every resource
- **Admin Roles:** Each role has a paired admin role at `role << 128`; admin can grant/revoke both regular and admin roles

### Bitmap Layout
```
 255         128 127            0
 +--------------+---------------+
 | Admin Roles  | Regular Roles |
 +--------------+---------------+
```

### Key Functions

| Function | Purpose |
|---|---|
| `grantRoles(resource, roleBitmap, account)` | Grant roles on a specific resource (reverts on ROOT_RESOURCE) |
| `revokeRoles(resource, roleBitmap, account)` | Revoke roles on a specific resource |
| `grantRootRoles(roleBitmap, account)` | Grant roles contract-wide on ROOT_RESOURCE |
| `revokeRootRoles(roleBitmap, account)` | Revoke roles contract-wide |
| `hasRoles(resource, roleBitmap, account)` | Check both resource AND ROOT_RESOURCE |

### Events
```solidity
event EACRolesChanged(uint256 resource, address account, uint256 oldRoleBitmap, uint256 newRoleBitmap);
```

**Source:** https://docs.ens.domains/ensv2/enhanced-access-control

### Deployment Status
EAC is integrated into the ENSv2 core contracts which are **deployed on both Sepolia and Mainnet** (see Deployment Addresses below). The StandaloneHCA contracts are also deployed:

| Contract | Sepolia Address |
|---|---|
| StandaloneHCAFactory | `0x6bad0176236e97b346b5dd13bcc8325b931ee8ab` |
| StandaloneHCAImplementation | `0xc940e5c5bf263c0e097054aecf73826769a72cee` |
| HCAOwnerAndSessionValidator | `0x4bf641590ab18e31b9f8789a3417a2620f860466` |

**Source:** https://docs.ens.domains/learn/deployments

---

## 6. ENSv2 Permissioned Resolver — Granting Agent Record-Edit Rights

**Source:** https://docs.ens.domains/ensv2/permissioned-resolver

### Architecture
In ENSv2, each account gets its own resolver instance (UUPS proxy). All names owned by the same account share one resolver. Records are stored as numbered bundles.

### Resolver Role Constants

| Role | Bit Value | Scope |
|---|---|---|
| `ROLE_SET_ADDRESS` | `1 << 0` | root or coin type |
| `ROLE_SET_TEXT` | `1 << 4` | root or text key |
| `ROLE_SET_CONTENTHASH` | `1 << 8` | root |
| `ROLE_SET_ABI` | `1 << 12` | root or content type |
| `ROLE_SET_INTERFACE` | `1 << 16` | root or interface ID |
| `ROLE_SET_NAME` | `1 << 20` | root |
| `ROLE_SET_DATA` | `1 << 24` | root or data key |
| `ROLE_LINK` | `1 << 28` | root |
| `ROLE_CAN_NAME` | `1 << 120` | root |
| `ROLE_UPGRADE` | `1 << 124` | root |

Admin role = `role << 128n`

**Source:** https://docs.ens.domains/ensv2/permissioned-resolver

### Setter Function Signatures (DNS-encoded name, NOT namehash)

```solidity
function setText(bytes name, string key, string value)      // ROLE_SET_TEXT
function setAddress(bytes name, uint256 coinType, bytes addressBytes) // ROLE_SET_ADDRESS
function setData(bytes name, string key, bytes value)        // ROLE_SET_DATA
function setContenthash(bytes name, bytes hash)              // ROLE_SET_CONTENTHASH
function multicall(bytes[] data) returns (bytes[])
```

**Source:** https://docs.ens.domains/ensv2/permissioned-resolver

### Granting an AI Agent Permission to Edit Records

**Option A: Grant all text records resolver-wide**
```typescript
const ROLE_SET_TEXT = 1n << 4n
await wallet.writeContract({
  address: resolverAddress,
  abi: permissionedResolverAbi,
  functionName: 'grantRootRoles',
  args: [ROLE_SET_TEXT, agentAddress],
})
```

**Option B: Grant a specific text key only (e.g., "agent-context")**
```typescript
const setter = encodeFunctionData({
  abi: permissionedResolverAbi,
  functionName: 'setText',
  args: ['0x', 'agent-context', ''],  // only selector and key matter
})
await wallet.writeContract({
  address: resolverAddress,
  abi: permissionedResolverAbi,
  functionName: 'grantSetterRoles',
  args: [setter, agentAddress],
})
```

**Option C: Grant all record types (text + data + address)**
```typescript
const ALL_SETTER_ROLES = (1n << 0n) | (1n << 4n) | (1n << 24n) // ADDR + TEXT + DATA
await wallet.writeContract({
  address: resolverAddress,
  abi: permissionedResolverAbi,
  functionName: 'grantRootRoles',
  args: [ALL_SETTER_ROLES, agentAddress],
})
```

**Important:** There is NO per-name scoping within a resolver — any role holder affects ALL names on that resolver instance. To restrict an agent to specific names, use a separate resolver instance.

**Source:** https://docs.ens.domains/ensv2/permissioned-resolver

### Revoking Agent Permissions
```typescript
await wallet.writeContract({
  address: resolverAddress,
  abi: permissionedResolverAbi,
  functionName: 'revokeRootRoles',
  args: [ROLE_SET_TEXT, agentAddress],
})
```

**Source:** https://docs.ens.domains/ensv2/permissioned-resolver

---

## 7. ENSv2 Deployment Addresses

### Sepolia (ENSv2 Active)

| Contract | Address |
|---|---|
| **Universal Resolver (Proxy)** | `0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe` |
| UniversalResolverV2 | `0x24e1d8e068620b647ca097f961a61055f4f42d72` |
| RootRegistry | `0xb458d6a3a77919449d03e7a6903c26827c1ec43f` |
| ETHRegistry | `0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4` |
| ETHRegistrar | `0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3` |
| PublicResolverV2 | `0xdc4a563d00f5c3012b699794eb9e13a561be386f` |
| ENSV2Resolver | `0x1cf3989ed3e5ec3cb1d731fc3777323813b61acf` |
| BatchRegistrar | `0x4a4c8b7cdab6b19dc2cdb417cdb53a2ccbaf5322` |
| PermissionedResolverImpl | `0x115eb53f0c60696633855f90b138178fb40b2b2c` |
| VerifiableFactory | `0xda70306c98e97ece36f997a21368e53298572991` |
| UserRegistryImpl | `0x0822d199699f0a9d378617817a1439663234a126` |
| StandaloneHCAFactory | `0x6bad0176236e97b346b5dd13bcc8325b931ee8ab` |
| HCAOwnerAndSessionValidator | `0x4bf641590ab18e31b9f8789a3417a2620f860466` |
| MockDAI | `0xf6fac8a58a0be13b9197f27c41b73162fe32572b` |
| MockUSDC | `0x240b0316df57887dbbe58b586508b19e633a14aa` |

### Mainnet (ENSv2 Active)

| Contract | Address |
|---|---|
| **Universal Resolver (Proxy)** | `0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe` |
| UniversalResolverV2 | `0x06fdd07f007adac667177b46ab2eb9a75132cfd5` |
| RootRegistry | `0x2553c09be6447beffdb86fa622ad41fb8f77a91e` |
| ETHRegistry | `0xf60aba43e1f7f3dab1186ff03b561401c9df85e2` |
| ETHRegistrar | `0xd6d8369e55c94ae8afa714e6cf7ab5be54d5cc81` |
| PermissionedResolverImpl | `0x565b0f456a04ac9b48758190e90030623cff57c5` |

**Note:** `0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe` is a proxy address used on ALL networks. Never hardcode the implementation address.

**Source:** https://docs.ens.domains/learn/deployments

---

## 8. Subname Creation on Sepolia

**Source:** https://docs.ens.domains/ensv2/subnames

### Two Approaches

**Approach 1: Wildcard Resolution (no token minting)**
- Store subname records directly in the PermissionedResolver
- Set resolver on parent name; write records for full names like `guard.sentinel.eth`
- Uses wildcard resolution — no subregistry needed
- Names without their own record bundle fall back to parent's default

**Approach 2: UserRegistry (owned ERC-1155 tokens)**
1. Deploy and initialize a UserRegistry
2. Attach it via `setSubregistry()` on the parent's registry
3. Register each label with owner, resolver, expiry, and role bitmap

### Using ens-cli for Subnames

```bash
# Deploy a subregistry for the parent
ens subregistry deploy parent.eth --deployer 0xYourAddr --chain sepolia --json
ens subregistry set parent.eth --registry 0xSubregistry --chain sepolia

# Create a subname
ens subname create sub.parent.eth --owner 0xNewOwner --chain sepolia
```

**Source:** https://github.com/ensdomains/ens-cli

### Fleet Subname Pattern
For the Sentinel agent fleet, create subnames like:
- `guard.sentinel.eth` — Sepolia guardian
- `hedera.sentinel.eth` — Hedera guardian
- `mcp.sentinel.eth` — MCP endpoint

Each subname can share the parent's resolver (wildcard) or have its own.

---

## 9. ens-cli Commands Reference

**Source:** https://github.com/ensdomains/ens-cli
**Status:** Experimental (not on npm, frequent breaking changes)

### Installation
```bash
npm install -g "https://pkg.pr.new/ensdomains/ens-cli/@ensdomains/cli@main"
```

### Registration (Two-Step, ENSv2)
```bash
# Step 1: Commit (save the returned secret!)
ens register commit sentinel.eth --owner 0xYourAddr --chain sepolia --json

# Step 2: Wait 60+ seconds, then reveal
ens register reveal sentinel.eth --owner 0xYourAddr --secret 0x... --chain sepolia --json
```
ENSv2 uses ERC-20 payment (MockUSDC on Sepolia); a nonzero `--value` is rejected.

### Setting Records
```bash
# Set text record
ens set text sentinel.eth --key agent-context --value "Sentinel risk guardian agent" --chain sepolia

# Set address
ens set address sentinel.eth --address 0x1234... --chain sepolia

# Batch set
ens set batch sentinel.eth --data '[
  {"type":"text","key":"agent-context","value":"..."},
  {"type":"text","key":"agent-endpoint[mcp]","value":"https://..."},
  {"type":"text","key":"agent-endpoint[web]","value":"https://..."},
  {"type":"address","address":"0x...","coinType":60}
]' --chain sepolia
```

### Resolver Deployment
```bash
# Deploy per-account ENSv2 OwnedResolver
ens resolver deploy 0xYourAddr --chain sepolia --json

# Deploy with initial records
ens resolver deploy 0xYourAddr \
  --name sentinel.eth \
  --records '[{"type":"address","address":"0x...","coinType":60}]' \
  --chain sepolia --json
```

### MCP Integration
```bash
ens --mcp         # Run in MCP stdio mode
ens mcp add       # Register as MCP server
```

**Source:** https://github.com/ensdomains/ens-cli

---

## 10. Resolving via Universal Resolver with viem (No Hard-Coded Addresses)

**Source:** https://docs.ens.domains/ensv2/tutorial-app-developers
**Minimum viem version:** `>= v2.35.0` (Source: https://docs.ens.domains/web/ensv2-readiness)

### Setup
```typescript
import { createPublicClient, http } from 'viem'
import { sepolia } from 'viem/chains'

const client = createPublicClient({
  chain: sepolia,  // Universal Resolver address auto-configured
  transport: http(),
})
```

**CRITICAL:** Do NOT hardcode the Universal Resolver address. viem pulls it from `client.chain.contracts.ensUniversalResolver.address` automatically.

**Source:** https://docs.ens.domains/ensv2/tutorial-app-developers

### Reading Text Records (ENSIP-26 agent records)
```typescript
import { normalize } from 'viem/ens'

// Read agent-context
const agentContext = await client.getEnsText({
  name: normalize('sentinel.eth'),
  key: 'agent-context',
})

// Read agent-endpoint[mcp]
const mcpEndpoint = await client.getEnsText({
  name: normalize('sentinel.eth'),
  key: 'agent-endpoint[mcp]',
})

// Read agent-registration (ENSIP-25)
const registration = await client.getEnsText({
  name: normalize('sentinel.eth'),
  key: 'agent-registration[0x...][1]',
})
```

### Reading Data Records (ENSIP-24 — for ENSIP-28 and ENSIP-31)

viem does NOT have a built-in `getEnsData` function. Use the Universal Resolver's `resolve()` directly:

```typescript
import { encodeFunctionData, decodeFunctionResult, namehash, toHex } from 'viem'
import { normalize, packetToBytes } from 'viem/ens'

// Encode the data() call per ENSIP-24
const dataAbi = [{
  name: 'data',
  type: 'function',
  stateMutability: 'view',
  inputs: [
    { name: 'node', type: 'bytes32' },
    { name: 'key', type: 'string' },
  ],
  outputs: [{ name: '', type: 'bytes' }],
}] as const

const callData = encodeFunctionData({
  abi: dataAbi,
  functionName: 'data',
  args: [namehash(normalize('sentinel.eth')), 'payment-preference'],
})

const dnsName = toHex(packetToBytes(normalize('sentinel.eth')))

// Call Universal Resolver's resolve()
const universalResolverAbi = [{
  name: 'resolve',
  type: 'function',
  stateMutability: 'view',
  inputs: [
    { name: 'name', type: 'bytes' },
    { name: 'data', type: 'bytes' },
  ],
  outputs: [
    { name: '', type: 'bytes' },
    { name: '', type: 'address' },
  ],
}] as const

const [resultData] = await client.readContract({
  // viem auto-resolves Universal Resolver address from chain config
  address: '0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe',
  abi: universalResolverAbi,
  functionName: 'resolve',
  args: [dnsName, callData],
})
```

**Source:** https://docs.ens.domains/ensip/24, https://viem.sh/docs/ens/actions/getEnsText

### Writing Records (ENSv2 PermissionedResolver)
```typescript
import { parseAbi, toHex, encodeFunctionData } from 'viem'
import { normalize, packetToBytes } from 'viem/ens'

const resolverAbi = parseAbi([
  'function setAddress(bytes name, uint256 coinType, bytes addressBytes)',
  'function setText(bytes name, string key, string value)',
  'function setData(bytes name, string key, bytes value)',
  'function multicall(bytes[] data) returns (bytes[])',
])

const dnsName = toHex(packetToBytes(normalize('sentinel.eth')))

// Get resolver address dynamically (NEVER hardcode!)
const resolverAddress = await client.getEnsResolver({
  name: normalize('sentinel.eth'),
})

// Set agent-context text record
await wallet.writeContract({
  address: resolverAddress,
  abi: resolverAbi,
  functionName: 'setText',
  args: [dnsName, 'agent-context', 'Sentinel: autonomous DeFi risk guardian...'],
})

// Set Hedera testnet address (coinType = 0x80000128)
await wallet.writeContract({
  address: resolverAddress,
  abi: resolverAbi,
  functionName: 'setAddress',
  args: [dnsName, 0x80000128n, hederaAddressBytes],
})

// Set payment-preference data record (ENSIP-31)
await wallet.writeContract({
  address: resolverAddress,
  abi: resolverAbi,
  functionName: 'setData',
  args: [dnsName, 'payment-preference', paymentPreferenceBytes],
})
```

**Source:** https://docs.ens.domains/ensv2/tutorial-app-developers

---

## 11. Representing Hedera in ENSIP-31 Payment Preference

### ERC-7930 Encoding for Hedera

Since Hedera's EVM-compatible layer uses standard EVM chain IDs and 20-byte addresses, use ChainType `0x0000` (EIP-155):

**Native HBAR on Hedera Testnet (chain ID 296 = `0x0128`):**
```
0x 0001 0000 02 0128 00
```
Breakdown: version=0001, chainType=0000, chainRefLen=02, chainRef=0128, addrLen=00 (native asset)

**Native HBAR on Hedera Mainnet (chain ID 295 = `0x0127`):**
```
0x 0001 0000 02 0127 00
```

**Example complete payment-preference value (HBAR testnet + ETH Sepolia):**
```
0x000100000201280000010000030AA36A700
```
This concatenates: HBAR-on-Hedera-testnet || ETH-on-Sepolia

**Source:** https://eips.ethereum.org/EIPS/eip-7930, https://docs.ens.domains/ensip/31, https://namespaces.chainagnostic.org/eip155/caip350

### ENSIP-19 Address Records for Hedera

| Record | Coin Type | Resolver Call |
|---|---|---|
| Sepolia address | `60` (or `0x80AA36A7`) | `setAddress(dnsName, 60n, sepoliaAddr)` |
| Hedera testnet address | `0x80000128` | `setAddress(dnsName, 0x80000128n, hederaAddr)` |
| Hedera mainnet address | `0x80000127` | `setAddress(dnsName, 0x80000127n, hederaAddr)` |

**Source:** https://docs.ens.domains/ensip/19

---

## 12. Contradictions with BRIEF.md

### Confirmed Accurate in BRIEF.md
1. **ENSIP-26 keys:** `agent-context`, `agent-endpoint[mcp]`, `agent-endpoint[a2a]`, `agent-endpoint[web]` -- CONFIRMED correct per official docs
2. **ENSIP-31 key:** `payment-preference` with ERC-7930 encoding -- CONFIRMED correct
3. **ENSIP-28:** `accounts[<chain-id>]` + signed EIP-712 consent -- CONFIRMED correct
4. **Universal Resolver via viem by default** -- CONFIRMED: viem auto-uses it from chain config
5. **ens-cli is experimental** -- CONFIRMED: "not production-ready, not released on npm"
6. **Enhanced Access Control optional (verify deployable first)** -- CONFIRMED: EAC IS deployed on Sepolia (StandaloneHCAFactory, HCAOwnerAndSessionValidator, PermissionedResolverImpl all have Sepolia addresses)

### Contradictions / Corrections

1. **BRIEF says "ENSIP-25"** in the ENS prize criteria list but does not describe it. ENSIP-25 is specifically about **AI Agent Registry verification** (linking an ENS name to an on-chain agent registry like ERC-8004). This is relevant and should be implemented if ERC-8004 is used.

2. **BRIEF says "ENSv2 Enhanced Access Control" is optional.** CORRECTION: EAC is NOT optional in ENSv2 — it IS the core permission system. What's optional is using it to delegate record-editing to agent addresses (vs. the owner managing records directly). The contracts ARE deployed on Sepolia.

3. **BRIEF mentions ENSIP-25/26/28/31 but not ENSIP-27 (Node Classification).** ENSIP-27 defines `class` and `schema` text records for classifying ENS nodes (e.g., class="Agent"). This could strengthen the ENS integration but is not mentioned in the brief.

---

## 13. Unresolved Questions

1. **Hedera native address format in ERC-7930:** Hedera has its own CAIP namespace (`hedera`) but NO CAIP-350 binary profile. Using EIP-155 ChainType `0x0000` with chain IDs 295/296 is the pragmatic path, but there is no official CASA endorsement of this for Hedera specifically. If a future `hedera` CAIP-350 profile is published, the encoding could differ.

2. **StandaloneHCA usage for agent sessions:** The StandaloneHCA contracts are deployed on Sepolia, but the detailed documentation page (`/ensv2/standalone-hca`) did not return content. The HCAOwnerAndSessionValidator likely enables session-key-style delegation (ideal for AI agents), but exact function signatures and usage patterns need verification from the contract source or further docs.

3. **ENSv2 registration cost on Sepolia:** Registration uses MockUSDC (`0x240b0316df57887dbbe58b586508b19e633a14aa`) which has a `mint()` function. The exact registration price for a name like `sentinel.eth` on Sepolia needs to be checked via `ens price sentinel.eth --chain sepolia`.

4. **viem's `getEnsData` for ENSIP-24:** As of viem v2.35.0, there is no built-in `getEnsData()` helper. Reading ENSIP-24 data records (payment-preference, accounts[]) requires manual `resolve()` calls through the Universal Resolver. This may change in future viem versions.

5. **ENSIP-28 proof generation for Hedera wallets:** The EIP-712 consent signature requires `accountChainId: 296` for Hedera testnet, but the domain `chainId` must be the chain where ENS records live (Sepolia = 11155111). Hedera wallets must be able to produce EIP-712 signatures — this works for Hedera EVM wallets but may not work for native Hedera accounts that don't support EIP-712.

6. **`sentinel.eth` name availability:** Whether `sentinel.eth` is available for registration on Sepolia (or mainnet) has not been verified. Use `ens available sentinel.eth --chain sepolia` to check.
