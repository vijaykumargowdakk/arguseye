# ArgusEye

ArgusEye is an end-to-end, multi-agent AI orchestrator designed to transform supply chain management from reactive damage control into proactive, automated resilience. By continuously ingesting global data—ranging from adverse news and financial filings to port congestion and geopolitical shifts—ArgusEye predicts vendor vulnerabilities before they impact operations. 

Moving beyond passive dashboards, it dynamically triggers automated mitigation workflows to secure alternative sourcing, ensuring seamless operational continuity.

---

## The Problem It Solves

Modern supply chains are highly fragmented and incredibly fragile. Traditional risk management relies on manual audits and static spreadsheets, meaning companies often discover a supplier is in crisis only after a shipment fails to arrive. 

Unstructured threat data (such as legal filings, local news, and labor strikes) is generated at a velocity that human analysts cannot track, leading to billions in lost revenue due to unforeseen disruptions.

---

## How It Works (The Architecture)

ArgusEye deploys an orchestrator framework utilizing specialized AI agents working in parallel:

### 🤖 Specialized AI Agents
*   **The Ingestion Agent:** Scans premium RSS feeds, global financial filings, and maritime logistics logs.
*   **The Contextual Risk Analyzer:** Eliminates keyword-matching noise using advanced LLM reasoning to evaluate entity resolution and calculate a localized *Supplier Health Score (0–100)* across Operational, Financial, and Macro-Geographic vectors.
*   **The Mitigation Agent:** When a high-risk threshold is crossed, this agent automatically drafts mitigation strategies, identifies secondary pre-vetted vendors, and prepares communications for procurement teams.

### ⚙️ Tech Stack & Infrastructure
*   **Data & Storage:** PostgreSQL with Vector Extension (`pgvector`) for storing supplier profiles, transaction logs, and real-time risk intelligence embeddings.
*   **Frontend/UI:** React, Vite, and Tailwind CSS for a high-fidelity, real-time risk command center dashboard.
