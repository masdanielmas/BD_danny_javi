const express = require("express");
const router = express.Router();
const Curso = require("../models/course");
const Leccion = require("../models/lesson");
const Progreso = require("../models/progress");
const Comentario = require("../models/comment");
const auth = require("../middleware/auth");
const esInstructor = require("../middleware/isInstructor");

// Obtener todas las lecciones de un curso
router.get("/cursos/:cursoId/lecciones", auth, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.cursoId);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Verificar acceso al curso
        if (!curso.estaPublicado && (!req.user || !req.user.isInstructor())) {
            return res.status(403).json({ message: "Acceso no autorizado" });
        }

        const lecciones = await Leccion.find({ cursoId: req.params.cursoId })
            .sort('orden');
        
        // Si el usuario está inscrito, incluir su progreso
        if (req.user) {
            const progreso = await Progreso.findOne({
                estudiante: req.user._id,
                curso: curso._id
            });

            if (progreso) {
                const leccionesConProgreso = lecciones.map(leccion => {
                    const progresoLeccion = progreso.lecciones_completadas.find(
                        lc => lc.leccion && lc.leccion.toString() === leccion._id.toString()
                    );
                    return {
                        ...leccion.toObject(),
                        completada: progresoLeccion ? progresoLeccion.completada : false,
                        tiempo_visto: progresoLeccion ? progresoLeccion.tiempo_visto : 0,
                        quiz_score: progresoLeccion ? progresoLeccion.quiz_score : null
                    };
                });
                return res.json(leccionesConProgreso);
            }
        }

        res.json(lecciones);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Obtener una lección específica
router.get("/cursos/:cursoId/lecciones/:leccionId", auth, async (req, res) => {
    try {
        const leccion = await Leccion.findOne({
            _id: req.params.leccionId,
            cursoId: req.params.cursoId
        });

        if (!leccion) {
            return res.status(404).json({ message: "Lección no encontrada" });
        }

        // Verificar acceso al curso
        const curso = await Curso.findById(req.params.cursoId);
        if (!curso.estaPublicado && (!req.user || !req.user.isInstructor())) {
            return res.status(403).json({ message: "Acceso no autorizado" });
        }

        res.json(leccion);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Crear una nueva lección
router.post("/cursos/:cursoId/lecciones", auth, esInstructor, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.cursoId);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Verificar que sea el instructor del curso
        if (curso.instructor.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "No autorizado para añadir lecciones a este curso" });
        }

        const leccion = new Leccion({
            ...req.body,
            cursoId: req.params.cursoId
        });

        const leccionGuardada = await leccion.save();
        res.status(201).json(leccionGuardada);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Actualizar una lección
router.put("/cursos/:cursoId/lecciones/:leccionId", auth, esInstructor, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.cursoId);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Verificar que sea el instructor del curso
        if (curso.instructor.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "No autorizado para editar lecciones de este curso" });
        }

        const leccion = await Leccion.findOneAndUpdate(
            { _id: req.params.leccionId, cursoId: req.params.cursoId },
            { ...req.body, actualizadoEn: Date.now() },
            { new: true }
        );

        if (!leccion) {
            return res.status(404).json({ message: "Lección no encontrada" });
        }

        res.json(leccion);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Eliminar una lección
router.delete("/cursos/:cursoId/lecciones/:leccionId", auth, esInstructor, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.cursoId);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Verificar que sea el instructor del curso
        if (curso.instructor.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "No autorizado para eliminar lecciones de este curso" });
        }

        const leccion = await Leccion.findOneAndDelete({
            _id: req.params.leccionId,
            cursoId: req.params.cursoId
        });

        if (!leccion) {
            return res.status(404).json({ message: "Lección no encontrada" });
        }

        res.json({ message: "Lección eliminada exitosamente" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Marcar lección como completada
router.post("/cursos/:cursoId/lecciones/:leccionId/completar", auth, async (req, res) => {
    try {
        const progreso = await Progreso.findOne({
            estudiante: req.user._id,
            curso: req.params.cursoId
        });

        if (!progreso) {
            return res.status(404).json({ message: "No estás inscrito en este curso" });
        }

        // Actualizar o añadir el progreso de la lección
        const indiceLeccion = progreso.lecciones_completadas.findIndex(
            lc => lc.leccion && lc.leccion.toString() === req.params.leccionId
        );

        if (indiceLeccion >= 0) {
            progreso.lecciones_completadas[indiceLeccion] = {
                ...progreso.lecciones_completadas[indiceLeccion],
                completada: true,
                fecha_completado: Date.now(),
                tiempo_visto: req.body.tiempo_visto || 0,
                quiz_score: req.body.quiz_score
            };
        } else {
            progreso.lecciones_completadas.push({
                leccion: req.params.leccionId,
                completada: true,
                fecha_completado: Date.now(),
                tiempo_visto: req.body.tiempo_visto || 0,
                quiz_score: req.body.quiz_score
            });
        }

        // Actualizar progreso general
        const curso = await Curso.findById(req.params.cursoId);
        const totalLecciones = await Leccion.countDocuments({ cursoId: req.params.cursoId });
        const leccionesCompletadas = progreso.lecciones_completadas.filter(lc => lc.completada).length;
        progreso.progreso_general = (leccionesCompletadas / totalLecciones) * 100;

        // Si completó todas las lecciones, generar certificado (URL al PDF en backend)
        if (progreso.progreso_general === 100) {
            progreso.certificado = {
                emitido: true,
                fecha_emision: Date.now(),
                url: `http://localhost:${process.env.PORT || 3000}/api/estudiante/certificados/${curso._id}/pdf`
            };
        }

        await progreso.save();
        res.json(progreso);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Desmarcar lección como completada
router.post("/cursos/:cursoId/lecciones/:leccionId/desmarcar", auth, async (req, res) => {
    try {
        const progreso = await Progreso.findOne({
            estudiante: req.user._id,
            curso: req.params.cursoId
        });

        if (!progreso) {
            return res.status(404).json({ message: "No estás inscrito en este curso" });
        }

        const indiceLeccion = progreso.lecciones_completadas.findIndex(
            lc => lc.leccion && lc.leccion.toString() === req.params.leccionId
        );

        if (indiceLeccion >= 0) {
            progreso.lecciones_completadas[indiceLeccion] = {
                ...progreso.lecciones_completadas[indiceLeccion],
                completada: false,
                fecha_completado: null
            };
        }

        const totalLecciones = await Leccion.countDocuments({ cursoId: req.params.cursoId });
        const leccionesCompletadas = progreso.lecciones_completadas.filter(lc => lc.completada).length;
        progreso.progreso_general = totalLecciones > 0 ? (leccionesCompletadas / totalLecciones) * 100 : 0;

        await progreso.save();
        res.json(progreso);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Crear una pregunta sobre una lección (solo estudiantes)
router.post("/cursos/:cursoId/lecciones/:leccionId/preguntas", auth, async (req, res) => {
    try {
        if (!req.user || req.user.rol !== 'estudiante') {
            return res.status(403).json({ message: "Solo los estudiantes pueden hacer preguntas" });
        }

        const curso = await Curso.findById(req.params.cursoId);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        const leccion = await Leccion.findOne({
            _id: req.params.leccionId,
            cursoId: req.params.cursoId
        });
        if (!leccion) {
            return res.status(404).json({ message: "Lección no encontrada" });
        }

        const contenido = (req.body && req.body.contenido || '').trim();
        if (!contenido) {
            return res.status(400).json({ message: "El contenido de la pregunta es obligatorio" });
        }

        const pregunta = new Comentario({
            autor: req.user._id,
            contenido,
            tipo: 'pregunta',
            curso: curso._id,
            leccion: leccion._id,
            estado: 'pendiente'
        });

        const guardada = await pregunta.save();
        const poblada = await guardada.populate('autor', 'nombre apellido rol');
        res.status(201).json(poblada);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Listar preguntas de una lección
router.get("/cursos/:cursoId/lecciones/:leccionId/preguntas", auth, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.cursoId);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        const leccion = await Leccion.findOne({
            _id: req.params.leccionId,
            cursoId: req.params.cursoId
        });
        if (!leccion) {
            return res.status(404).json({ message: "Lección no encontrada" });
        }

        const preguntas = await Comentario.find({
            leccion: leccion._id,
            tipo: 'pregunta'
        })
            .sort('-createdAt')
            .populate('autor', 'nombre apellido rol')
            .populate('respuestas.autor', 'nombre apellido rol');

        res.json(preguntas);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Responder a una pregunta de una lección (solo instructor del curso)
router.post("/cursos/:cursoId/lecciones/:leccionId/preguntas/:preguntaId/responder", auth, esInstructor, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.cursoId);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Verificar que sea el instructor del curso
        if (curso.instructor.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "No autorizado para responder preguntas de este curso" });
        }

        const contenido = (req.body && req.body.contenido || '').trim();
        if (!contenido) {
            return res.status(400).json({ message: "El contenido de la respuesta es obligatorio" });
        }

        const pregunta = await Comentario.findOne({
            _id: req.params.preguntaId,
            leccion: req.params.leccionId,
            curso: req.params.cursoId,
            tipo: 'pregunta'
        });

        if (!pregunta) {
            return res.status(404).json({ message: "Pregunta no encontrada" });
        }

        pregunta.respuestas.push({
            autor: req.user._id,
            contenido,
            es_respuesta_instructor: true
        });
        pregunta.estado = 'respondida';
        await pregunta.save();

        const poblada = await Comentario.findById(pregunta._id)
            .populate('autor', 'nombre apellido rol')
            .populate('respuestas.autor', 'nombre apellido rol');

        res.json(poblada);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;