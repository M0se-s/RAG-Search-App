# RAG Search App

A **Next.js** (App Router) web app that lets you **upload documents** (PDF/DOCX/TXT), stores them in **Supabase** (Storage + Postgres w/ vector search), and then answers questions using **RAG (Retrieval-Augmented Generation)** with **Google Gemini embeddings + generation**.

---

## Features

- **Document upload & ingestion**
  - Supported: **PDF**, **DOCX**, **TXT**
  - Extracts text, splits into chunks, generates embeddings, stores in Supabase
- **Semantic search + answer generation**
  - Embeds your query
  - Retrieves top matching chunks via Supabase RPC (`match_documents`)
  - Generates an answer using Gemini with the retrieved chunks as context
- **Document management API**
  - List documents (deduplicated by `document_id`)
  - Fetch a document’s full reconstructed text
  - Download/view the original file from Supabase Storage
  - Delete document (chunks + stored file)
- **Clean UI**
  - Search box that calls `/api/search`
  - Displays answer + sources returned by the backend

---

## Tech Stack

- **Next.js 16** (App Router)
- **React 19**
- **TypeScript**
- **Tailwind CSS**
- **Supabase**
  - Storage bucket: `documents`
  - Table: `documents` (chunked text + metadata + embeddings)
  - RPC: `match_documents` (vector similarity search)
- **Google Gemini**
  - Embeddings: `gemini-embedding-001` (1536 dims)
  - Generation: `gemini-3-flash-preview`

---

## Project Structure

```text
app/
  api/
    documents/route.ts   # list/get/download/delete docs
    search/route.ts      # query -> retrieve -> generate answer
    upload/route.ts      # upload -> extract -> chunk -> embed -> store
  components/
    Navigation.tsx
    UploadModal.tsx
    PDFViewerModal.tsx
  layout.tsx
  page.tsx               # main search UI
  globals.css
public/
```

---

## Getting Started

### 1) Install dependencies

```bash
npm install
```

### 2) Set environment variables

Create a `.env.local` in the project root:

```bash
# Supabase (client / anon)
NEXT_PUBLIC_SUPABASE_URL=YOUR_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY=YOUR_SUPABASE_ANON_KEY

# Supabase (server / optional but recommended for Storage ops)
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY

# Google Gemini
GOOGLE_API_KEY=YOUR_GOOGLE_API_KEY
```

Notes:
- Uploading to Supabase Storage may require `SUPABASE_SERVICE_ROLE_KEY` depending on your bucket policies (RLS / storage permissions).
- The app uses the `documents` storage bucket name literally.

### 3) Run the dev server

```bash
npm run dev
```

Open `http://localhost:3000`.

---

## Available Scripts

```bash
npm run dev    # start dev server
npm run build  # build production bundle
npm run start  # start production server
npm run lint   # run eslint
```

---

## How It Works (RAG Pipeline)

### Upload/Ingestion (`POST /api/upload`)
1. Accepts a multipart form upload (`file`)
2. Uploads original file to Supabase Storage (`documents` bucket)
3. Extracts text:
   - PDF: parses text content
   - DOCX: uses mammoth
   - TXT: reads UTF-8
4. Splits text into chunks (default: **800** chars with **100** overlap)
5. Generates an embedding per chunk using **Gemini embeddings**
6. Inserts each chunk into Supabase table `documents` with:
   - `content` (chunk text)
   - `embedding` (stored as JSON string)
   - `metadata` (source filename, document_id, chunk index, file_url, etc.)

### Search/Answer (`POST /api/search`)
1. Embeds the user query
2. Calls Supabase RPC `match_documents` to retrieve similar chunks
3. Builds a context string from retrieved chunk content
4. Calls Gemini generation with:
   - `Context: ...`
   - `Question: ...`
5. Returns:
   - `answer`
   - `sources` (the retrieved chunks from Supabase)

---

## API

### `POST /api/upload`
Upload and ingest a document.

- Request: `multipart/form-data` with field `file`
- Response (success):
  - `documentId`, `fileName`, `chunks`, `textLength`, `fileUrl`

### `POST /api/search`
Ask a question against your uploaded documents.

- Body:
```json
{ "query": "your question here" }
```

- Response:
```json
{
  "answer": "string",
  "sources": [
    {
      "content": "matched chunk text",
      "metadata": { "source": "filename.pdf", "...": "..." }
    }
  ]
}
```

### `GET /api/documents`
List all documents (deduplicated by `document_id`).

### `GET /api/documents?id=<document_id>`
Get a single document’s reconstructed full text + metadata.

### `GET /api/documents?id=<document_id>&file=true`
Download the original file.

### `GET /api/documents?id=<document_id>&file=true&view=true`
View the original file inline (primarily for PDFs).

### `DELETE /api/documents?id=<document_id>`
Deletes document chunks from the database and removes the stored file (if found).

---

## Supabase Setup (Expected)

You’ll need, at minimum:

- A **Storage bucket** named: `documents`
- A **table** named: `documents` with columns similar to:
  - `content` (text)
  - `metadata` (json/jsonb)
  - `embedding` (vector or json/text depending on your implementation)
- An RPC function named: **`match_documents`** used by `/api/search`

> Tip: The backend calls `supabase.rpc("match_documents", { query_embedding, match_threshold, match_count })`.

---

## Troubleshooting

- **Upload fails with RLS / row-level security**
  - Set `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`
  - Ensure your Storage policies allow uploads (or use service role for server-side upload)
- **No answers / weak retrieval**
  - Confirm embeddings are being inserted into the `documents` table
  - Confirm `match_documents` exists and returns expected rows
  - Increase `match_count` in `app/api/search/route.ts` if you want more context
- **Unsupported file type**
  - Only **.pdf**, **.docx**, and **.txt** are accepted

---

## License

Add a license if you plan to publish this publicly (MIT/Apache-2.0/etc.).
