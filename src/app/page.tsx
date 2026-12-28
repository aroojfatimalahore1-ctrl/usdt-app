"use client";

import { useState } from "react";
import { formatUnits, isAddress, parseUnits } from "viem";
import { bsc } from "wagmi/chains";
import {
  useAccount,
  useConnect,
  useDisconnect,
  useReadContract,
  useSwitchChain,
  useWriteContract,
} from "wagmi";

const USDT_ADDRESS =
  (process.env.NEXT_PUBLIC_USDT_ADDRESS as `0x${string}`) ||
  "0x55d398326f99059fF775485246999027B3197955";

const erc20Abi = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

export default function HomePage() {
  const { address, chainId, isConnected } = useAccount();
  const { connectors, connectAsync, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync, isPending: isSwitching } = useSwitchChain();
  const { writeContractAsync, isPending: isSending } = useWriteContract();

  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const { data: rawBalance } = useReadContract({
    address: USDT_ADDRESS,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });

  const balance = rawBalance ? formatUnits(rawBalance, 18) : "0.00";
  const isWrongChain = isConnected && chainId !== bsc.id;

  async function handlePaste() {
    const text = await navigator.clipboard.readText();
    setRecipient(text.trim());
  }

  async function handleNext(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setTxHash(null);

    if (!isConnected) {
      setStatus("Pehle wallet connect karein.");
      return;
    }
    if (!isAddress(recipient)) {
      setStatus("Durust EVM address likhein.");
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setStatus("Durust USDT amount likhein.");
      return;
    }

    try {
      if (chainId !== bsc.id) {
        await switchChainAsync({ chainId: bsc.id });
      }
      const hash = await writeContractAsync({
        address: USDT_ADDRESS,
        abi: erc20Abi,
        functionName: "transfer",
        args: [recipient, parseUnits(amount, 18)],
      });
      setTxHash(hash);
      setStatus("Transaction bhej di gayi hai.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Transaction fail ho gayi.");
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }}>
      <form
        onSubmit={handleNext}
        style={{ width: "100%", maxWidth: 420, border: "1px solid #ddd", borderRadius: 12, padding: 20 }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16 }}>
          <h1 style={{ fontSize: 18, fontWeight: 600 }}>Send USDT</h1>
          {isConnected ? (
            <button type="button" onClick={() => disconnect()}>
              {address?.slice(0, 6)}...{address?.slice(-4)}
            </button>
          ) : (
            <div style={{ display: "flex", gap: 6 }}>
              {connectors.map((c) => (
                <button
                  key={c.uid}
                  type="button"
                  disabled={isConnecting}
                  onClick={() => connectAsync({ connector: c })}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {isWrongChain && (
          <div style={{ marginBottom: 12 }}>
            <button type="button" disabled={isSwitching} onClick={() => switchChainAsync({ chainId: bsc.id })}>
              Switch to BSC
            </button>
          </div>
        )}

        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="Address or Domain Name"
            style={{ flex: 1, padding: 8 }}
          />
          <button type="button" onClick={handlePaste}>
            Paste
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount"
            style={{ flex: 1, padding: 8 }}
          />
          <button type="button" onClick={() => setAmount(balance)}>
            USDT Max
          </button>
        </div>

        <div style={{ fontSize: 13, marginBottom: 14 }}>Balance: {balance} USDT</div>

        <button type="submit" disabled={isSending || isSwitching} style={{ width: "100%", padding: 10 }}>
          {isSending ? "Sending..." : "Next"}
        </button>

        {status && <p style={{ fontSize: 13, marginTop: 10 }}>{status}</p>}
        {txHash && <p style={{ fontSize: 12, wordBreak: "break-all" }}>Tx: {txHash}</p>}
      </form>
    </main>
  );
}
