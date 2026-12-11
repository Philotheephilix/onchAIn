"use client";

import { useState, useRef, useCallback, useEffect, useId, useMemo } from "react";
import Parallax from "@/components/Parallax";
import BackLink from "@/components/demo/BackLink";
import NetworkBadge from "@/components/demo/NetworkBadge";
import AddressRef from "@/components/demo/AddressRef";
import { EXPLORER } from "@/lib/config";
import { SPAM_MODEL, SPAM_EXAMPLES, loadVocab, tokenize, classify, estimateGas } from "@/lib/spam";
import s from "./page.module.css";

function useElapsed(running) {
  const [elapsed, setElapsed] = useState("0.0");
  const start = useRef(0);
  useEffect(() => {
    if (!running) { setElapsed("0.0"); return; }
    start.current = Date.now();
    const tick = setInterval(() => setElapsed(((Date.now() - start.current) / 1000).toFixed(1)), 100);
    return () => clearInterval(tick);
  }, [running]);
  return elapsed;
}

function CopyHexButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };
  return (
    <button type="button" className={s.copyBtn} onClick={copy}
      title={copied ? "Copied" : "Copy hex"} aria-label={copied ? "Hex copied" : "Copy hex"}>
      {copied ? (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-6.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M3.5 10.5V3.5A1 1 0 0 1 4.5 2.5h6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}

function HexRow({ value }) {
  const [open, setOpen] = useState(false);
  return (
    <span className={s.hexRow}>
      <code className={s.hexSnippet}>{open ? value : `${value.slice(0, 42)}…`}</code>
      <span className={s.hexActions}>
        <CopyHexButton text={value} />
        <button className={s.expandBtn} onClick={() => setOpen(!open)} type="button">
          {open ? "collapse" : "expand"}
        </button>
      </span>
    </span>
  );
}

/* Probability meter: ham on the left, spam on the right. */
function Meter({ pSpam }) {
  const pct = Math.round(pSpam * 1000) / 10;
  return (
    <div className={s.meter} role="img" aria-label={`Spam probability ${pct}%`}>
      <div className={s.meterTrack}>
        <div className={s.meterFill} style={{ width: `${pct}%` }} data-spam={pSpam >= 0.5} />
        <div className={s.meterMid} />
      </div>
      <div className={s.meterScale}>
        <span>ham</span>
        <span>{pct.toFixed(1)}% spam</span>
        <span>spam</span>
      </div>
    </div>
  );
}

export default function SpamDemo() {
  const id = useId();
  const abortRef = useRef(null);
  const [vocab, setVocab] = useState(null);
  const [vocabError, setVocabError] = useState(null);
  const [text, setText] = useState(SPAM_EXAMPLES[0].text);
  const [active, setActive] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const elapsed = useElapsed(loading);

  useEffect(() => {
    loadVocab().then(setVocab).catch((e) => setVocabError(e.message));
  }, []);

  const tok = useMemo(() => (vocab ? tokenize(vocab, text) : null), [vocab, text]);

  const run = useCallback(async () => {
    if (!tok) return;
    if (abortRef.current) abortRef.current.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setLoading(true);
    setError(null);
    try {
      const r = await classify(tok.ids, { signal: ac.signal });
      setResult({ ...r, tokens: tok.ids.length, pieces: tok.pieces, ids: tok.ids, text });
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message || "Classification failed");
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }, [tok, text]);

  const cancel = useCallback(() => {
    if (abortRef.current) { abortRef.current.abort(); abortRef.current = null; }
    setLoading(false);
  }, []);

  const pick = (i) => {
    setText(SPAM_EXAMPLES[i].text);
    setActive(i);
    setError(null);
  };

  const isSpam = result && result.label === 1;
  const etherscan = `${EXPLORER.sepolia}/address/${SPAM_MODEL.address}`;
  const gasNow = tok ? estimateGas(tok.ids.length) : null;

  return (
    <Parallax as="section" className={`io-container ${s.page}`}>
      <BackLink />

      <header className={`${s.header} io-reveal io-reveal-2`}>
        <div className={s.headerTop}>
          <p className="io-eyebrow">On-chain BERT</p>
          <NetworkBadge status="live" chain="Sepolia" />
        </div>
        <h2>Spam or not, decided <em>on-chain</em>.</h2>
        <p className={`io-lead ${s.lead}`}>
          A Hugging Face BERT spam filter, compiled to int8 and run inside a single{" "}
          <code>eth_call</code>. Type a text message and the contract returns its verdict.
        </p>
        <span className={s.honest}>
          bert-tiny trained on English SMS messages, 98.5% accurate on 400 held-out messages &mdash;
          a working demo, not a production filter. Inputs are capped at {SPAM_MODEL.maxTokens} tokens by the RPC&rsquo;s gas limit.
        </span>
      </header>

      <div className={`${s.layout} io-reveal io-reveal-3`}>
        {/* ---- LEFT: input ---- */}
        <div className={`io-card ${s.controls}`}>
          <div className={s.presets} role="group" aria-label="Example messages">
            {SPAM_EXAMPLES.map((ex, i) => (
              <button key={ex.label} type="button"
                className={active === i && text === ex.text ? s.presetBtnActive : s.presetBtn}
                onClick={() => pick(i)}>
                {ex.label}
              </button>
            ))}
          </div>

          <label className={s.fieldLabel} htmlFor={`${id}-msg`}>Message</label>
          <textarea
            id={`${id}-msg`}
            className={s.textarea}
            value={text}
            rows={6}
            maxLength={1000}
            onChange={(e) => { setText(e.target.value); setActive(null); }}
            placeholder="Type or paste a text message"
          />

          <div className={s.tokenInfo} aria-live="polite">
            {vocabError ? (
              <span className={s.warn}>{vocabError}</span>
            ) : !tok ? (
              <span>Loading tokenizer&hellip;</span>
            ) : (
              <>
                <span>{tok.ids.length} / {SPAM_MODEL.maxTokens} tokens</span>
                <span>~{Math.round(gasNow / 1e6)}M gas</span>
                {tok.truncated && <span className={s.warn}>truncated to {SPAM_MODEL.maxTokens} tokens</span>}
              </>
            )}
          </div>

          <div className={s.classifyRow}>
            <button className={s.classifyBtn} onClick={run} disabled={loading || !tok || !text.trim()} type="button">
              {loading ? (<><span className={s.spinner} aria-hidden="true" />Classifying&hellip;</>) : "Classify on-chain"}
            </button>
            {loading && (
              <button className={s.cancelBtn} onClick={cancel} type="button">Cancel</button>
            )}
          </div>

          {error && (
            <div className={s.error} role="alert">
              {error}
              <button className={s.retryBtn} onClick={run} type="button">Retry</button>
            </div>
          )}
        </div>

        {/* ---- RIGHT: result ---- */}
        <div className={s.results} role="status" aria-live="polite">
          {loading && (
            <div className={s.elapsedBar}>
              <span className={s.spinner} aria-hidden="true" />
              <span>{elapsed}s &mdash; the contract runs about {Math.round((gasNow || 0) / 1e6)}M gas of BERT</span>
            </div>
          )}

          {result ? (
            <div className={s.verdictCard}>
              <div className={s.verdictTop}>
                <span className={`${s.verdictLabel} ${isSpam ? s.verdictSpam : s.verdictHam}`}>
                  {isSpam ? "Spam" : "Not spam"}
                </span>
                <span className={s.verdictSub}>{SPAM_MODEL.labels[result.label]}</span>
              </div>
              <Meter pSpam={result.probs[1]} />
              <div className={s.facts}>
                <div className={s.fact}>
                  <div className={s.factValue}>{result.tokens}</div>
                  <div className={s.factLabel}>Tokens</div>
                </div>
                <div className={s.fact}>
                  <div className={s.factValue}>{Math.round(result.gas / 1e6)}M</div>
                  <div className={s.factLabel}>Gas (view call)</div>
                </div>
                <div className={s.fact}>
                  <div className={s.factValue}>{(result.ms / 1000).toFixed(2)}s</div>
                  <div className={s.factLabel}>Round trip</div>
                </div>
              </div>
            </div>
          ) : !loading ? (
            <div className={s.placeholder}>
              <svg className={s.placeholderIcon} viewBox="0 0 48 48" fill="none" aria-hidden="true">
                <rect x="6" y="10" width="36" height="26" rx="6" stroke="var(--ink-3)" strokeWidth="2" strokeDasharray="6 4" />
                <path d="M14 36l-4 6 10-6" stroke="var(--ink-3)" strokeWidth="2" strokeLinejoin="round" />
              </svg>
              <p className={s.placeholderText}>Pick an example or type a message, then classify.</p>
            </div>
          ) : null}

          {result && (
            <details className={s.explainer}>
              <summary className={s.explainerSummary}>What just happened?</summary>
              <div className={s.explainerBody}>
                <p>
                  Your browser split the message into {result.tokens} WordPiece tokens using the
                  model&rsquo;s own vocabulary, then sent them in an <code>eth_call</code> to the
                  OnchainBert contract on Sepolia.
                </p>
                <p>
                  The contract read the model&rsquo;s 4.66 MB of int8 weights from {SPAM_MODEL.chunks} data
                  contracts and ran the full BERT forward pass: embeddings, two transformer layers with
                  attention, the pooler and the classifier. All of it is integer math, so any node returns
                  the same two logits for the same tokens. Nothing ran on a server.
                </p>
                <div className={s.pieces} aria-label="Tokens sent to the contract">
                  {result.pieces.map((p, i) => (
                    <span key={i} className={p.startsWith("[") ? s.pieceSpecial : s.piece}>{p}</span>
                  ))}
                </div>
              </div>
            </details>
          )}

          {result && (
            <div className={s.evidence}>
              <div className={s.evidenceTitle}>On-chain evidence</div>
              <div className={s.evidenceRow}>
                <span className={s.evidenceKey}>Contract</span>
                <span className={s.evidenceVal}>
                  <AddressRef label="OnchainBert on Etherscan" address={SPAM_MODEL.address} href={etherscan} />
                </span>
              </div>
              <div className={s.evidenceRow}>
                <span className={s.evidenceKey}>Logits</span>
                <span className={s.evidenceVal}>
                  <code className={s.hexSnippet}>
                    ham {result.logits[0].toFixed(4)} · spam {result.logits[1].toFixed(4)}
                  </code>
                </span>
              </div>
              <div className={s.evidenceRow}>
                <span className={s.evidenceKey}>Calldata</span>
                <span className={s.evidenceVal}><HexRow value={result.calldata} /></span>
              </div>
              <div className={s.evidenceRow}>
                <span className={s.evidenceKey}>Raw return</span>
                <span className={s.evidenceVal}><HexRow value={result.raw} /></span>
              </div>
            </div>
          )}

          <div className={s.modelCard}>
            <div className={s.evidenceTitle}>The model</div>
            <dl className={s.modelList}>
              <div><dt>Source</dt><dd>
                <a href={`https://huggingface.co/${SPAM_MODEL.hfRepo}`} target="_blank" rel="noopener noreferrer">
                  {SPAM_MODEL.hfRepo}
                </a>
              </dd></div>
              <div><dt>Architecture</dt><dd>BERT, 2 layers, hidden 128, 2 heads, 4.4M params</dd></div>
              <div><dt>On-chain form</dt><dd>int8 weights, {SPAM_MODEL.chunks} data contracts, {(SPAM_MODEL.blobBytes / 1e6).toFixed(2)} MB</dd></div>
              <div><dt>Weights SHA-256</dt><dd><code className={s.hash}>{SPAM_MODEL.blobSha256}</code></dd></div>
              <div><dt>Checked</dt><dd>400 held-out messages: same predictions as the original float model</dd></div>
            </dl>
          </div>
        </div>
      </div>
    </Parallax>
  );
}
