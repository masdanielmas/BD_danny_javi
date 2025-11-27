const mongoose = require("mongoose");

const cursoSchema = mongoose.Schema({
    titulo: {
        type: String,
        required: true,
    },
    descripcion: {
        type: String,
        required: true,
    },
    instructor: {
        type: mongoose.Schema.Types.ObjectId,
        // referenciar al modelo de usuario (rol instructor)
        ref: 'User',
        required: true,
    },
    categoria: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
        required: true,
    },
    nivel: {
        type: String,
        enum: ['principiante', 'intermedio', 'avanzado'],
        required: true,
    },
    precio: {
        type: Number,
        required: true,
    },
    duracion: {
        type: Number, // duración en minutos
        required: true,
    },
    miniatura: {
        type: String,
        required: true,
    },
    requisitos: [{
        type: String
    }],
    objetivos: [{
        type: String
    }],
    calificacion: {
        type: Number,
        default: 0,
    },
    totalEstudiantes: {
        type: Number,
        default: 0,
    },
    estaPublicado: {
        type: Boolean,
        default: false,
    },
    creadoEn: {
        type: Date,
        default: Date.now,
    },
    actualizadoEn: {
        type: Date,
        default: Date.now,
    }
});

module.exports = mongoose.model("Curso", cursoSchema);