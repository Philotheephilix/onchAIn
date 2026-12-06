# LayerZero V2 -- Cross-Chain Policy Transport

**Forward delivery CONFIRMED.** Policy v1 was committed on Hedera and delivered to Sepolia over LayerZero V2 with DVN verification. The mirror's `policyState()` returns version=1 with matching model and schema hashes.

## Confirmed Delivery Evidence

| Item | Value |
|---|---|
| **Source OApp** (Hedera EID 40285) | [`0x7C7c73E0B2cD3674326E2c9E65208Acd2A9bC7D0`](https://hashscan.io/testnet/contract/0x7C7c73E0B2cD3674326E2c9E65208Acd2A9bC7D0) |
| **Mirror OApp** (Sepolia EID 40161) | [`0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA`](https://sepolia.etherscan.io/address/0xb04aBdEe847F3F142c7B836203C6BEbB1Af65ADA) |
| **setupReady** | `true` on both OApps, peers wired bidirectionally |
| **Policy send tx** | [`0x77fc412b...`](https://hashscan.io/testnet/transaction/0x77fc412b7707c1bc15ea6737d8837d5a25c3fa64c824c7b3018f1cec9c09ea0b) |
| **GUID** | `0x9321cb0a059a18ff2496091258716de2645df0c5c11444d86daa8c30b4543d3d` |
| **Mirror receive tx** | [`0x2840587f...`](https://sepolia.etherscan.io/tx/0x2840587f33c1714c61f4119ad6c1b8c34538c34f1e0dfec3f68a3f76ee57a2d4) |
| **Mirror policyState()** | version=1, modelHash `0xc7c92cb7...feb001`, schemaHash `0xe87ed8db...b4693` |

## What It Does

LayerZero V2 is load-bearing infrastructure in onchAIn, not decorative. It transports the risk policy from Hedera (the policy source-of-truth) to Sepolia (the enforcement point where the Uniswap v4 hook runs). Without a delivered policy, the Sepolia mirror returns `version=0` and the hook blocks all swaps -- the system is fail-closed by design.

```
Hedera                           LayerZero DVN + Executor                    Sepolia
  |                                                                             |
  commitPolicy(snapshot) --> sendPolicy(version, options) ---------> _lzReceive()
  HederaPolicySourceOApp              via LZ EndpointV2             SepoliaPolicyMirrorOApp
                                                                     _validate() + _replace()
                                                                           |
                                                                     policyState() --> RiskGuardHook
```

## Contracts

| File | Description |
|---|---|
| [`contracts/HederaPolicySourceOApp.sol`](contracts/HederaPolicySourceOApp.sol) | `commitPolicy` (L18) + `sendPolicy` (L26) -- Hedera side |
| [`contracts/SepoliaPolicyMirrorOApp.sol`](contracts/SepoliaPolicyMirrorOApp.sol) | `_lzReceive` (L57) + `bindEvidenceSource` (L52) -- Sepolia side |
| [`contracts/PolicyState.sol`](contracts/PolicyState.sol) | `_validate` (L14) -- shared policy validation (version, cutoff, hash match) |
| [`contracts/SentinelOApp.sol`](contracts/SentinelOApp.sol) | Base OApp with `_payNative` override (L100) for Hedera sub-tinybar fee precision |

## Honest Scope

- **Forward delivery (Hedera -> Sepolia):** Confirmed with on-chain send and receive transactions.
- **Reverse delivery (Sepolia -> Hedera):** The evidence return path is wired (contracts deployed, peers set) but has not been exercised with a live transaction. Stated plainly.
- **Hook integration:** The confirmed delivery feeds the standalone OApp pair. Connecting it to a new hook/pool for live swap enforcement is a separate future task (see [IMPLEMENTATION.md](IMPLEMENTATION.md) for the plan).

## Hedera Fee Gotcha

Hedera's native unit is tinybar (1e8) but EVM `msg.value` is weibar (1e18). LayerZero quotes the fee in tinybar on Hedera, so the send must multiply by 1e10 or the endpoint reverts `NotEnoughNative`. The `_payNative` override in `SentinelOApp.sol` handles this.
