"use client";

import { useState, useEffect } from "react";
import type { Message } from "@prisma/client";

export default function MessagesPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [newContent, setNewContent] = useState("");
  const [error, setError] = useState("");

  const fetchMessages = async () => {
    try {
      const res = await fetch("/api/messages");
      if (res.ok) setMessages(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: newContent }),
    });
    
    if (res.ok) {
      setNewContent("");
      fetchMessages();
    } else {
      setError("Failed to add message");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this message?")) return;
    await fetch(`/api/messages/${id}`, { method: "DELETE" });
    fetchMessages();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1>Global Message Pool</h1>
        <p>These messages are chosen randomly when a contact has no personal pool.</p>
      </div>

      <div className="glass-panel mb-8" style={{ padding: "1.5rem" }}>
        <h3 className="mb-4">Add Global Message</h3>
        <form onSubmit={handleAdd} className="flex gap-4 items-center">
          <input 
            type="text" 
            placeholder="e.g. Hey! It's been a while, how are things?" 
            value={newContent} 
            onChange={e => setNewContent(e.target.value)} 
            required 
            style={{ flex: 1 }}
          />
          <button type="submit">Add Message</button>
        </form>
        {error && <p className="mt-2" style={{ color: "var(--accent-danger)" }}>{error}</p>}
      </div>

      <div className="glass-panel" style={{ padding: "1rem 0" }}>
        {loading ? (
          <p style={{ padding: "1.5rem", textAlign: "center" }}>Loading...</p>
        ) : messages.length === 0 ? (
          <p style={{ padding: "1.5rem", textAlign: "center" }}>No messages in the global pool.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Message Content</th>
                <th style={{ width: "100px" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {messages.map(msg => (
                <tr key={msg.id}>
                  <td>{msg.content}</td>
                  <td>
                    <button 
                      onClick={() => handleDelete(msg.id)}
                      className="danger"
                      style={{ padding: "0.4rem 0.8rem", fontSize: "0.85rem" }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
