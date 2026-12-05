import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import solc from 'solc';
import { keccak256 } from 'ethers';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Deliberate explicit source names: frontend and unrelated experiments cannot enter this build.
export const sourceNames = [
  'src/bnn/BinaryInference64.sol', 'src/bnn/ModelStore.sol', 'src/SentinelTypes.sol',
  'src/interfaces/ISentinelBNN.sol', 'src/interfaces/ISentinelContextRegistry.sol',
  'src/interfaces/ISentinelPolicy.sol', 'src/interfaces/ISentinelEvaluationSource.sol',
  'src/SentinelBNN.sol', 'src/ContextRegistry.sol', 'test/SentinelTraceHarness.sol',
  'test/ContextAdapterHarness.sol', 'test/RawRuntimeStore.sol'
];
export function compile() {
  for (const name of sourceNames) {
    if (!fs.existsSync(path.join(root, name))) throw new Error(`Missing spine source: ${name}`);
  }
  if (!solc.version().startsWith('0.8.30+commit.73712a01')) throw new Error(`Unexpected solc ${solc.version()}`);
  const input = { language: 'Solidity', sources: Object.fromEntries(sourceNames.map(name =>
    [name, { content: fs.readFileSync(path.join(root, name), 'utf8') }])), settings: {
    optimizer: { enabled: true, runs: 200 }, viaIR: true, evmVersion: 'shanghai',
    metadata: { bytecodeHash: 'none' }, outputSelection: { '*': { '*': ['abi', 'metadata',
      'storageLayout', 'evm.bytecode', 'evm.deployedBytecode'] } }
  }};
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  for (const error of output.errors ?? []) console.error(error.formattedMessage);
  if ((output.errors ?? []).some(e => e.severity === 'error')) throw new Error('Solidity compile failed');
  const out = path.join(root, 'build'); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'standard-input.json'), JSON.stringify(input, null, 2));
  fs.writeFileSync(path.join(out, 'standard-output.json'), JSON.stringify(output, null, 2));
  const artifacts = {};
  for (const [source, contracts] of Object.entries(output.contracts)) {
    for (const [name, c] of Object.entries(contracts)) {
      const artifact = { contractName: name, sourceName: source, compilerVersion: solc.version(),
        abi: c.abi, metadata: c.metadata, storageLayout: c.storageLayout,
        bytecode: '0x' + c.evm.bytecode.object, deployedBytecode: '0x' + c.evm.deployedBytecode.object,
        linkReferences: c.evm.bytecode.linkReferences,
        deployedLinkReferences: c.evm.deployedBytecode.linkReferences,
        immutableReferences: c.evm.deployedBytecode.immutableReferences,
        runtimeHash: keccak256('0x' + c.evm.deployedBytecode.object) };
      if (c.evm.deployedBytecode.object.length / 2 > 24576) throw new Error(`${name} exceeds EIP-170`);
      if (c.evm.bytecode.object.length / 2 > 49152) throw new Error(`${name} exceeds EIP-3860`);
      artifacts[name] = artifact;
      fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(artifact, null, 2));
      if (c.evm.bytecode.object) console.log(`${name}: init ${c.evm.bytecode.object.length / 2} B, runtime ${c.evm.deployedBytecode.object.length / 2} B, ${artifact.runtimeHash}`);
    }
  }
  fs.writeFileSync(path.join(out, 'compile-manifest.json'), JSON.stringify({ compilerVersion: solc.version(),
    settings: input.settings, sourceNames, compileCount: 1 }, null, 2));
  return artifacts;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) compile();
