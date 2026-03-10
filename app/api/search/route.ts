import { createClient } from "@supabase/supabase-js";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!,
);

const geminiKey = process.env.GOOGLE_API_KEY;
const ai = new GoogleGenAI({});

export async function POST(req: Request) {
  try {
    const { query } = await req.json();

    // Generate embedding for the user's query
    // This converts the search query into the same vector space as document chunks
    const emb = await ai.models.embedContent({
      contents: [query],
      model: "gemini-embedding-001",
      config: {
        outputDimensionality: 1536,
      },
    });

    // Find similar documents using vector similarities search
    // The match_documents function finds the 5 most similar chunks
    const { data: results, error } = await supabase.rpc("match_documents", {
      query_embedding: JSON.stringify(emb.embeddings![0].values),
      match_threshold: 0.0, // Accept any similarity (you can increase this for stricter matching)
      match_count: 5, // Return top 5 most similar chunks
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Combine retireved chunks into context
    // These chunks will be used as context for the AI to generate an answer
    const context = results?.map((r: any) => r.content).join("|n---|n") || "";

    // Generate answer using OpenAI with retrieved context
    // This is the "Generation" part of RAG
    const completion = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Context: ${context}\n\nQuestion: ${query}`,
      config: {
        systemInstruction:
          "You are a helpful assistant. Use the provided context to answer questions. If the answer is not in the context, say you do not know.",
      },
    });

    return NextResponse.json({
      answer: completion.text,
      sources: results,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
