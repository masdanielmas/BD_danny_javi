const mongoose = require("mongoose");
 
const progresoSchema = mongoose.Schema({
    estudiante: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    curso: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Curso',
        required: true
    },
    lecciones_completadas: [{
        leccion: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Leccion'
        },
        completada: {
            type: Boolean,
            default: false
        },
        fecha_completado: Date,
        tiempo_visto: Number, // en segundos
        quiz_score: Number
    }],
    progreso_general: {
        type: Number,
        default: 0
    },
    ultima_leccion: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Leccion'
    },
    certificado: {
        emitido: {
            type: Boolean,
            default: false
        },
        fecha_emision: Date,
        url: String
    },
    notas: [{
        leccion: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Lesson'
        },
        contenido: String,
        fecha: {
            type: Date,
            default: Date.now
        }
    }],
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

// Índice compuesto para evitar duplicados
progresoSchema.index({ estudiante: 1, curso: 1 }, { unique: true });

module.exports = mongoose.model("Progreso", progresoSchema);