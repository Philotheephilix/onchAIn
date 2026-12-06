// Test-only harness: no production import of this module, keys stay in closures.
import {createEacRuntime,createEacCore,runtimeContextId} from '../src/eac-execution-core.mjs';
export function createOfflineHarness({temporaryRepositoryRoot,temporaryStateDir,localProvider,resolutionClient,clock,syntheticOwnerSigner,syntheticAgentSigners,resolvers,rootResolver,subregistry}){
 const fields={evidenceDomain:{kind:'OFFLINE_TEST_ONLY'},repositoryRoot:temporaryRepositoryRoot,stateDir:temporaryStateDir,chainId:11155111,owner:syntheticOwnerSigner.address,modelAgents:syntheticAgentSigners.map(s=>s.address),modelNames:['risk-bnn.onchainai.eth','bytechat.onchainai.eth'],resolvers,rootResolver,subregistry,rpcProvider:localProvider,resolutionClient,clock,credentials:()=>({owner:syntheticOwnerSigner,agents:syntheticAgentSigners})};
 fields.evidenceDomain.contextId=runtimeContextId(fields);const core=createEacCore(createEacRuntime(fields));
 return Object.freeze({evidenceDomain:Object.freeze(fields.evidenceDomain),runReviewShapedFixture:fixturePath=>core.validateExecutionBinding(fixturePath),runBoundedFixture:options=>core.executeReviewed(options),openJournal:(options,file)=>core.openExactJournal(options,file),withNonceLane:(journal,fn)=>core.withNonceLane(journal,fn),close:()=>{}});
}
