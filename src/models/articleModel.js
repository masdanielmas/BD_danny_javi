const mongoose = require("mongoose");

const articleSchema = mongoose.Schema({
    titulo: {
        type: String,
        required: true,
    },
    autores: {
        type: [String],
        required: true,
    },
    ano_publicacion: {
        type: Number,
        required: true,
    },
    resumen: {
        type: String,
        required: true,
    },
    cantidad_referencias: {
        type: Number,
        required: true,
    },
    nombre_bd: {
        type: String,
        required: true,
    },
    nombre_publicacion: {
        type: String,
        required: true,
    },
    url: {
        type: String,
        required: true,
    },
    pdf: {
        type: String,
        required: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model("Article", articleSchema);
