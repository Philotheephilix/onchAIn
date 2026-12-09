"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { CHAIN_ID } from "./config";

const CHAINS = {
  [CHAIN_ID.hedera]: {
    chainId: `0x${CHAIN_ID.hedera.toString(16)}`,
    chainName: "Hedera Testnet",
    nativeCurrency: { name: "HBAR", symbol: "HBAR", decimals: 18 },
    rpcUrls: ["https://testnet.hashio.io/api"],
    blockExplorerUrls: ["https://hashscan.io/testnet"],
  },
  [CHAIN_ID.sepolia]: {
    chainId: `0x${CHAIN_ID.sepolia.toString(16)}`,
    chainName: "Sepolia",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"],
    blockExplorerUrls: ["https://sepolia.etherscan.io"],
  },
};

const STORAGE_KEY = "onchain_wallet_connected";

const WalletContext = createContext(null);

export function WalletProvider({ children }) {
  const [address, setAddress] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);
  const mountedRef = useRef(true);

  const getProvider = useCallback(() => {
    if (typeof window === "undefined") return null;
    return window.ethereum ?? null;
  }, []);

  const handleAccountsChanged = useCallback((accounts) => {
    if (!mountedRef.current) return;
    if (accounts.length === 0) {
      setAddress(null);
      setChainId(null);
      localStorage.removeItem(STORAGE_KEY);
    } else {
      setAddress(accounts[0]);
      localStorage.setItem(STORAGE_KEY, "1");
    }
  }, []);

  const handleChainChanged = useCallback((hexChainId) => {
    if (!mountedRef.current) return;
    setChainId(parseInt(hexChainId, 16));
  }, []);

  // Reconnect on mount if previously connected
  useEffect(() => {
    mountedRef.current = true;
    const provider = getProvider();
    if (!provider || !localStorage.getItem(STORAGE_KEY)) return;

    provider.request({ method: "eth_accounts" }).then((accounts) => {
      if (!mountedRef.current) return;
      if (accounts.length > 0) {
        setAddress(accounts[0]);
        provider.request({ method: "eth_chainId" }).then((hex) => {
          if (mountedRef.current) setChainId(parseInt(hex, 16));
        });
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    });

    return () => { mountedRef.current = false; };
  }, [getProvider]);

  // Subscribe to provider events
  useEffect(() => {
    const provider = getProvider();
    if (!provider) return;
    provider.on("accountsChanged", handleAccountsChanged);
    provider.on("chainChanged", handleChainChanged);
    return () => {
      provider.removeListener("accountsChanged", handleAccountsChanged);
      provider.removeListener("chainChanged", handleChainChanged);
    };
  }, [getProvider, handleAccountsChanged, handleChainChanged]);

  const connect = useCallback(async () => {
    const provider = getProvider();
    if (!provider) {
      setError("No wallet found. Install MetaMask.");
      return;
    }
    setConnecting(true);
    setError(null);
    try {
      const accounts = await provider.request({ method: "eth_requestAccounts" });
      if (!mountedRef.current) return;
      setAddress(accounts[0]);
      localStorage.setItem(STORAGE_KEY, "1");
      const hex = await provider.request({ method: "eth_chainId" });
      if (!mountedRef.current) return;
      setChainId(parseInt(hex, 16));
    } catch (e) {
      if (!mountedRef.current) return;
      if (e.code === 4001) {
        setError("Connection rejected.");
      } else {
        setError(e.message ?? "Connection failed.");
      }
    } finally {
      if (mountedRef.current) setConnecting(false);
    }
  }, [getProvider]);

  const disconnect = useCallback(() => {
    setAddress(null);
    setChainId(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const switchChain = useCallback(async (targetChainId) => {
    const provider = getProvider();
    if (!provider) return;
    const hex = `0x${targetChainId.toString(16)}`;
    try {
      await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
    } catch (e) {
      // 4902 = chain not added yet
      if (e.code === 4902) {
        const params = CHAINS[targetChainId];
        if (params) {
          await provider.request({ method: "wallet_addEthereumChain", params: [params] });
        }
      }
    }
  }, [getProvider]);

  const chainName = chainId === CHAIN_ID.hedera
    ? "Hedera Testnet"
    : chainId === CHAIN_ID.sepolia
      ? "Sepolia"
      : chainId
        ? `Chain ${chainId}`
        : null;

  const connected = Boolean(address);

  return (
    <WalletContext.Provider value={{
      address,
      chainId,
      chainName,
      connected,
      connecting,
      error,
      connect,
      disconnect,
      switchChain,
    }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within WalletProvider");
  return ctx;
}
