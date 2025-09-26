// server.js
import express from "express";
import dotenv from "dotenv";
import fs from "fs";
import fsp from "fs/promises";
import CloudConvert from "cloudconvert";
import AdmZip from "adm-zip";

dotenv.config();

const app = express();
const PORT = 3000;

// Servir archivos estáticos
app.use(express.static("."));
app.use("/output", express.static("output"));

// Inicializar CloudConvert
const cloudConvert = new CloudConvert(process.env.CLOUDCONVERT_API_KEY);
console.log("🔑 API Key cargada:", process.env.CLOUDCONVERT_API_KEY ? "✅ Sí" : "❌ No");

// Ruta de conversión (usa un archivo PDF fijo)
app.get("/convert", async (req, res) => {
  try {
    const inputFileName = "Detección y diagnóstico de fallas en motores mediante el análisis de vibraciones aplicando técnicas de inteligencia artificial.pdf"; // 👈 cambia aquí el nombre del PDF
    const originalName = inputFileName.replace(/\.pdf$/i, "");

    // Crear el job de conversión
    const job = await cloudConvert.jobs.create({
      tasks: {
        "import-pdf": { operation: "import/upload" },
        "convert-html": {
          operation: "convert",
          input: "import-pdf",
          output_format: "html",
          engine: "pdf2htmlex" // 👈 motor recomendado
        },
        "export-html": { operation: "export/url", input: "convert-html" }
      }
    });

    console.log("📤 Job creado:", JSON.stringify(job, null, 2));

    // Subir el archivo
    const uploadTask = job.tasks.find(t => t.name === "import-pdf");
    const inputFile = fs.createReadStream(inputFileName);
    await cloudConvert.tasks.upload(uploadTask, inputFile);
    console.log("📤 Archivo subido:", inputFileName);

    // Esperar a que termine
    const updatedJob = await cloudConvert.jobs.wait(job.id);
    console.log("📥 Job actualizado:", JSON.stringify(updatedJob, null, 2));

    const exportTask = updatedJob.tasks.find(t => t.name === "export-html");

    if (!exportTask?.result?.files?.length) {
      console.error("❌ No se obtuvo archivo convertido. Revisa el log anterior.");
      return res.status(500).json({ ok: false, error: "No se obtuvo archivo convertido" });
    }

    // Descargar el archivo convertido
    const file = exportTask.result.files[0];
    const response = await fetch(file.url);
    const buf = Buffer.from(await response.arrayBuffer());

    await fsp.mkdir("./output", { recursive: true });

    let htmlPath;
    if (file.filename.endsWith(".zip")) {
      // Caso ZIP
      const zipPath = `./output/${originalName}.zip`;
      await fsp.writeFile(zipPath, buf);

      const zip = new AdmZip(zipPath);
      const extractDir = `./output/${originalName}_html`;
      zip.extractAllTo(extractDir, true);

      htmlPath = `/output/${originalName}_html/index.html`;
    } else {
      // Caso HTML directo
      htmlPath = `/output/${originalName}.html`;
      await fsp.writeFile(`./output/${originalName}.html`, buf);
    }

    console.log("✅ Conversión terminada. Archivo guardado en:", htmlPath);

    return res.json({ ok: true, html: htmlPath });
  } catch (err) {
    console.error("❌ Error en la conversión:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
});
