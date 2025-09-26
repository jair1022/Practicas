import dotenv from "dotenv";
dotenv.config();

console.log("API Key cargada:", process.env.CLOUDCONVERT_API_KEY ? "✅ Sí" : "❌ No");
