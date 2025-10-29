const express = require("express");
const router = express.Router();
const Article = require("../models/articleModel");

// Util: validar campos requeridos para POST/PUT
function validateArticlePayload(payload) {
    const required = [
        "titulo",
        "autores",
        "ano_publicacion",
        "resumen",
        "cantidad_referencias",
        "nombre_bd",
        "nombre_publicacion",
        "url",
        "pdf",
    ];
    const missing = [];
    required.forEach((k) => {
        if (payload[k] === undefined || payload[k] === null || payload[k] === "") missing.push(k);
    });
    return missing;
}

// Crear nuevo artículo
router.post("/articles", async (req, res) => {
    try {
        const missing = validateArticlePayload(req.body);
        if (missing.length) return res.status(400).json({ message: "Campos requeridos faltantes", missing });

        const article = new Article(req.body);
        const saved = await article.save();
        res.status(201).json(saved);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Consultar todos los artículos (soporta query simple: ?limit=10&skip=0)
router.get("/articles/all", async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 0;
        const skip = parseInt(req.query.skip) || 0;
        const data = await Article.find().skip(skip).limit(limit).exec();
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Consultar todos los artículos (alias)
router.get("/articles", async (req, res) => {
    try {
        // Permitir filtrar por titulo parcial: ?titulo=foo
        const filter = {};
        if (req.query.titulo) filter.titulo = { $regex: req.query.titulo, $options: "i" };
        const limit = parseInt(req.query.limit) || 0;
        const skip = parseInt(req.query.skip) || 0;
        const data = await Article.find(filter).skip(skip).limit(limit).exec();
        res.json(data);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Consultar un artículo por su id
router.get("/articles/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const data = await Article.findById(id).exec();
        if (!data) return res.status(404).json({ message: "Article not found" });
        res.json(data);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Actualizar un artículo por su id
router.put("/articles/:id", async (req, res) => {
    try {
        const { id } = req.params;
        // Validación opcional: si envían body vacío, rechazar
        if (!req.body || Object.keys(req.body).length === 0) return res.status(400).json({ message: "Cuerpo vacío" });

        // Si quieres validación estricta en PUT, descomenta:
        // const missing = validateArticlePayload(req.body);
        // if (missing.length) return res.status(400).json({ message: "Campos requeridos faltantes", missing });

        const data = await Article.findByIdAndUpdate(id, req.body, { new: true, runValidators: true }).exec();
        if (!data) return res.status(404).json({ message: "Article not found" });
        res.json(data);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Eliminar un artículo por su id
router.delete("/articles/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const data = await Article.findByIdAndDelete(id).exec();
        if (!data) return res.status(404).json({ message: "Article not found" });
        res.json({ message: "Article deleted", data });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

module.exports = router;
