# 🏪 ParaKhata
### Smart Digital Khata for Neighbourhood Retailers

**Traditional Trust. Intelligent Retail.**

ParaKhata is an AI-powered digital bookkeeping and retail management platform designed to modernize traditional neighbourhood *khata* systems.

It helps local shopkeepers manage customers, orders, payments, outstanding balances, collections, and deliveries through a unified digital workspace.

Unlike conventional billing applications, ParaKhata integrates **Geniffy-powered long-term customer memory**, enabling shopkeepers to retrieve customer-specific purchase history and preferences across different sessions.

A returning customer can simply say:

> "Same as last week, plus 2 kg atta."

ParaKhata retrieves the relevant previous order context and prepares an editable order draft for the shopkeeper to review and confirm.

**Our Core Innovation: SAVE → RETURN → RETRIEVE → CONTINUE**

---

## 🚨 The Problem

Neighbourhood retailers often depend on handwritten ledgers and personal memory to manage everyday business operations.

Common challenges include:

- Maintaining customer purchase records.
- Tracking outstanding credit and payments.
- Remembering previous customer orders.
- Managing payment commitments.
- Organizing deliveries and collections.
- Handling repeat orders efficiently.

Traditional digital billing applications primarily focus on transaction recording and often lack persistent, customer-specific contextual memory.

ParaKhata addresses this gap by combining digital bookkeeping with intelligent customer memory.

## 💡 Our Solution

ParaKhata introduces a smart digital khata ecosystem that combines traditional retail workflows with AI-powered memory.

The platform focuses on three pillars:

1. **Digital Bookkeeping:** Organized customer records, transactions, payments, and outstanding balances.
2. **Intelligent Customer Memory:** Persistent customer-specific purchase context using Geniffy.
3. **Smart Retail Operations:** Order management, collection tracking, and delivery coordination.

---

## ✨ Key Features

### 🧠 1. AI-Powered Customer Memory

- Remembers customer-specific purchase history.
- Retrieves relevant previous orders across sessions.
- Supports contextual repeat ordering.
- Uses Geniffy as the long-term memory layer.
- Maintains customer-level memory separation.
- Supports memory correction and management.

### 🛒 2. Smart Order Management

- Natural-language order creation.
- Repeat-order retrieval.
- Editable order drafts.
- Order confirmation workflow.
- English, Bengali, and Hindi support.

### 📒 3. Digital Khata

- Customer-wise transaction records.
- Credit and outstanding balance tracking.
- Payment history.
- Purchase records.
- Updated ledger balances.

### 👥 4. Customer Management

- Customer profiles.
- Purchase history.
- Payment records.
- Individual customer information.
- Customer-specific activity.

### 💰 5. Collection Management

- Payment promise tracking.
- Due and overdue payment views.
- Collection status management.
- Copyable payment reminder messages.

### 🚚 6. Delivery Management

- Daily delivery overview.
- Pending delivery tracking.
- Collection briefing.
- Delivery status updates.

### 📊 7. Intelligent Dashboard

- Sales overview.
- Outstanding credit.
- Today's orders.
- Pending deliveries.
- Collection statistics.
- Weekly activity visualization.

### 🌐 8. Multilingual Experience

Designed for neighbourhood retailers with support for:

- English
- বাংলা (Bengali)
- हिन्दी (Hindi)

The order parser supports natural-language phrases and Bengali and Devanagari numerals.

---

## 🔥 What Makes ParaKhata Different?

Traditional digital khata applications primarily store transaction records.

ParaKhata goes further by introducing customer-aware long-term memory.

| Stage | Function |
|---|---|
| SAVE | Store customer-specific order context. |
| RETURN | Retrieve context when a customer returns. |
| RETRIEVE | Recall relevant previous purchase information. |
| CONTINUE | Prepare an editable repeat-order draft. |

This transforms a conventional digital ledger into a context-aware retail assistant.

---

## 🧠 Geniffy Integration

Geniffy acts as the long-term memory layer of ParaKhata.

It enables customer context to remain accessible across different sessions.

### Memory Capabilities

- Persistent customer context.
- Customer-specific memory retrieval.
- Repeat-order assistance.
- Memory correction.
- Memory management.
- Shop-level memory organization.

### Memory Architecture

```text
              PARA KHATA SHOP
                     |
              PARAKHATA_SHOP_ID
                     |
                GENIFFY SPACE
                     |
          +----------+----------+
          |          |          |
          ▼          ▼          ▼
      CUSTOMER A  CUSTOMER B  CUSTOMER C
          |          |          |
          ▼          ▼          ▼
      Purchase   Purchase   Purchase
      History    History    History
          |          |          |
          ▼          ▼          ▼
       Customer-Scoped Memory Retrieval
```

The application uses one Geniffy space per shop, with customer-level labels and server-side validation to scope memory retrieval.

---

## 🔄 How It Works

### Example: Returning Customer

**Step 1 — First Visit**

A customer purchases:
- 5 kg rice
- 2 kg atta
- 1 litre mustard oil

The confirmed order is recorded in the digital ledger, and customer-specific context is saved through Geniffy when configured.

**Step 2 — Customer Returns**

The customer visits again after several days.

**Step 3 — Natural-Language Request**

The customer says:

"Same as last week, plus 2 kg atta."

**Step 4 — Memory Retrieval**

ParaKhata retrieves the relevant customer-specific order context.

**Step 5 — Smart Order Draft**

The application prepares an editable order draft using the previous order and requested changes.

**Step 6 — Confirmation**

The shopkeeper reviews and confirms the order before it becomes a transaction.

---

## 🛠️ Technology Stack

| Category | Technology |
|---|---|
| Frontend | Next.js 15 |
| UI Library | React 19 |
| Programming Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Backend | Next.js API Routes |
| Database | SQLite |
| AI Memory | Geniffy SDK |
| Charts | Recharts |
| Icons | Lucide React |
| Runtime | Node.js 22.5+ |
| Deployment | Render / Docker |

---

## 🏗️ System Architecture

```text
                  SHOPKEEPER
                       |
                       ▼
               PARAKHATA FRONTEND
                 Next.js + React
                       |
                       ▼
                   API LAYER
                       |
              +--------+--------+
              |                 |
              ▼                 ▼
          SQLITE DB         GENIFFY SDK
              |                 |
              ▼                 ▼
       Customer Records    Long-Term Memory
       Orders              Customer Context
       Payments            Repeat Orders
       Transactions        Memory Retrieval
              |                 |
              +--------+--------+
                       |
                       ▼
                SMART KHATA SYSTEM
```

---

## 📂 Project Structure

```text
.
├── package.json
├── render.yaml
└── digital-khata/
    ├── app/
    │   ├── api/
    │   ├── customers/
    │   ├── orders/
    │   ├── khata/
    │   ├── collections/
    │   ├── deliveries/
    │   ├── memory/
    │   ├── settings/
    │   └── page.tsx
    │
    ├── components/
    ├── data/
    ├── lib/
    │   ├── db/
    │   ├── orders/
    │   ├── memory.ts
    │   └── ...
    │
    ├── scripts/
    ├── .env.example
    ├── Dockerfile
    └── package.json
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js 22.5 or later.
- npm.
- Git.
- Geniffy API key for long-term memory functionality.

### 1. Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
cd YOUR_REPOSITORY_FOLDER
```

### 2. Install Dependencies

From the repository root:

```bash
npm run install:app
```

Alternatively:

```bash
cd digital-khata
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file inside the `digital-khata` directory.

```env
GENIFFY_API_KEY=your_geniffy_api_key
PARAKHATA_SHOP_ID=shop_para_demo
PARAKHATA_DB_PATH=
```

| Variable | Description |
|---|---|
| GENIFFY_API_KEY | Enables Geniffy long-term memory. |
| PARAKHATA_SHOP_ID | Identifies the shop's Geniffy memory space. |
| PARAKHATA_DB_PATH | Optional SQLite database file location. |

**Important:** Keep your API key private. Never commit `.env.local` or expose the key in frontend code.

Geniffy can be left unconfigured for local ledger/demo use, but long-term memory functionality requires a valid API key.

### 4. Run the Development Server

From the repository root:

```bash
npm run dev
```

Or from the application directory:

```bash
npm run dev
```

### 5. Open the Application

Visit:

http://localhost:3000

---

## 🧪 Testing and Verification

Run the following commands from the repository root.

**TypeScript Validation**

```bash
npm run lint
```

**Production Build**

```bash
npm run build
```

**Verification Suite**

```bash
npm test
```

**Geniffy Memory Test**

```bash
npm run test:memory
```

The verification suite covers:

- Order and payment recording.
- Outstanding balance calculations.
- Duplicate payment prevention.
- Repeat-order retrieval.
- English and Bengali order parsing.
- Item removal from repeat-order drafts.
- Draft confirmation workflows.
- Customer memory isolation.
- Geniffy correction and shop-space isolation when configured.

Live Geniffy tests require a valid API key.

---

## 🌍 Deployment

ParaKhata includes Docker and Render deployment configuration.

The deployment setup supports:

- Docker-based application deployment.
- Render Blueprint configuration.
- Application health checks.
- Persistent SQLite storage.
- Server-side Geniffy environment configuration.

### Deployment Steps

1. Push the project to GitHub.
2. Connect the repository to Render.
3. Deploy using the included `render.yaml`.
4. Configure the Geniffy API key.
5. Configure a unique shop ID.
6. Ensure persistent storage is mounted at `/app/data`.
7. Verify the `/api/health` endpoint.

For manual production execution:

```bash
npm run build
npm start
```

---

## 🔐 Security and Privacy

ParaKhata uses customer-scoped memory retrieval and server-side validation.

The project is currently a buildathon prototype. Before production use, additional safeguards should be implemented:

- Shopkeeper authentication.
- Role-based authorization.
- Secure session management.
- Rate limiting.
- Input validation.
- Data backup and recovery.
- Customer privacy and consent workflows.
- Production database security.

Demo customer records use fictional information and should not be treated as real customer data.

---

## 🎯 Future Scope

We envision expanding ParaKhata into a comprehensive AI-powered retail ecosystem.

Potential future improvements include:

- WhatsApp-based order integration.
- Voice-enabled order creation.
- AI-powered demand forecasting.
- Inventory management.
- Smart stock alerts.
- Automated invoice generation.
- Digital payment gateway integration.
- Advanced business analytics.
- Multi-shop management.
- Regional-language voice assistance.

---

## 🌟 Our Vision

Our vision is to make digital transformation accessible to every neighbourhood retailer.

Small businesses deserve intelligent technology without complicated enterprise systems.

ParaKhata aims to bridge the gap between traditional retail practices and modern AI-powered business management.

We believe the future of neighbourhood retail should be:

- Simple.
- Intelligent.
- Accessible.
- Context-aware.
- Customer-centric.

---

## 🏆 Buildathon Information

**Event:** Studio1 Buildathon 2026

**Problem Statement:** PS-02 — Digital Khata for Neighbourhood Retail

**Project Name:** ParaKhata

**Category:** AI-Powered Retail Technology

**Core Innovation:** Geniffy-powered long-term customer memory for neighbourhood retail.

**Primary Objective:** Transform traditional bookkeeping into an intelligent, customer-aware digital retail experience.

---

## 👩‍💻 Project Philosophy

ParaKhata is built around one simple idea:

**A neighbourhood shop should remember its customers, not just their transactions.**

By combining digital bookkeeping with long-term contextual memory, we aim to make everyday retail interactions smarter and more convenient.

---

<p align="center">

# PARA KHATA

### Traditional Trust. Intelligent Retail.

**SAVE → RETURN → RETRIEVE → CONTINUE**

*Empowering the neighbourhood shops of tomorrow.*

</p>
