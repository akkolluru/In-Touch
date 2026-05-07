"use client";

import { useState, useEffect } from "react";
import type { ContactDetail } from "@/src/types";

export default function ContactsPage() {
  const [contacts, setContacts] = useState<ContactDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [error, setError] = useState("");

  const fetchContacts = async () => {
    try {
      const res = await fetch("/api/contacts");
      if (res.ok) {
        setContacts(await res.json());
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName, phone: newPhone }),
    });
    
    if (res.ok) {
      setNewName("");
      setNewPhone("");
      fetchContacts();
    } else {
      const data = await res.json();
      setError(data.error || "Failed to add contact");
    }
  };

  const handleTogglePause = async (id: string, isPaused: boolean) => {
    await fetch(`/api/contacts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pause", paused: !isPaused }),
    });
    fetchContacts();
  };

  const handleResetEscalation = async (id: string) => {
    await fetch(`/api/contacts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "resetEscalation" }),
    });
    fetchContacts();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1>Tracked Contacts</h1>
      </div>

      <div className="glass-panel mb-8" style={{ padding: "1.5rem" }}>
        <h3 className="mb-4">Add New Contact</h3>
        <form onSubmit={handleAdd} className="flex gap-4 items-center">
          <input 
            type="text" 
            placeholder="Name" 
            value={newName} 
            onChange={e => setNewName(e.target.value)} 
            required 
            style={{ maxWidth: "250px" }}
          />
          <input 
            type="tel" 
            placeholder="Phone Number (e.g. +91...)" 
            value={newPhone} 
            onChange={e => setNewPhone(e.target.value)} 
            required 
            style={{ maxWidth: "250px" }}
          />
          <button type="submit">Add Contact</button>
        </form>
        {error && <p className="mt-2" style={{ color: "var(--accent-danger)" }}>{error}</p>}
      </div>

      <div className="glass-panel" style={{ padding: "1rem 0", overflowX: "auto" }}>
        {loading ? (
          <p style={{ padding: "1.5rem", textAlign: "center" }}>Loading contacts...</p>
        ) : contacts.length === 0 ? (
          <p style={{ padding: "1.5rem", textAlign: "center" }}>No contacts tracked yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Status</th>
                <th>Last Active</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map(contact => (
                <tr key={contact.id}>
                  <td style={{ fontWeight: 500 }}>{contact.name}</td>
                  <td>{contact.phone}</td>
                  <td>
                    <span className={`badge ${contact.status.toLowerCase()}`}>
                      {contact.status}
                    </span>
                    {contact.unansweredCount > 0 && (
                      <span style={{ fontSize: "0.75rem", marginLeft: "0.5rem", color: "var(--text-muted)" }}>
                        ({contact.unansweredCount} sent)
                      </span>
                    )}
                  </td>
                  <td>
                    {contact.lastActivityAt 
                      ? new Date(contact.lastActivityAt).toLocaleDateString() 
                      : "Never"}
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => handleTogglePause(contact.id, contact.status === "PAUSED")}
                        className={contact.status === "PAUSED" ? "secondary" : "danger"}
                        style={{ padding: "0.4rem 0.8rem", fontSize: "0.85rem" }}
                      >
                        {contact.status === "PAUSED" ? "▶ Resume" : "⏸ Pause"}
                      </button>
                      
                      {contact.status === "ESCALATED" && (
                        <button 
                          onClick={() => handleResetEscalation(contact.id)}
                          style={{ padding: "0.4rem 0.8rem", fontSize: "0.85rem", background: "var(--accent-success)" }}
                        >
                          ✓ Reset
                        </button>
                      )}
                    </div>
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
