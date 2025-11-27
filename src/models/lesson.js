const mongoose = require("mongoose");

const leccionSchema = mongoose.Schema({
    titulo: {
        type: String,
        required: true,
    },
    cursoId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Curso',
        required: true,
    },
    orden: {
        type: Number,
        required: true,
    },
    contenido: {
        type: String,
        required: true,
    },
    urlVideo: {
        type: String,
    },
    duracion: {
        type: Number, // duración en minutos
        required: true,
    },
    recursos: [{
        titulo: String,
        url: String,
        tipo: {
            type: String,
            enum: ['pdf', 'video', 'enlace', 'codigo']
        }
    }],
    cuestionario: [{
        pregunta: String,
        opciones: [String],
        respuestaCorrecta: Number
    }],
    creadoEn: {
        type: Date,
        default: Date.now,
    },
    actualizadoEn: {
        type: Date,
        default: Date.now,
    }
});

module.exports = mongoose.model("Leccion", leccionSchema);