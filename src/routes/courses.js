const express = require("express");
const router = express.Router();
const Curso = require("../models/course");
const Leccion = require("../models/lesson");
const Progreso = require("../models/progress");
const Comentario = require("../models/comment");
const auth = require("../middleware/auth");
const esInstructor = require("../middleware/isInstructor");

// Listar cursos (público)
router.get("/cursos", async (req, res) => {
    try {
        const filtro = {};
        // Filtros opcionales
        if (req.query.categoria) filtro.categoria = req.query.categoria;
        if (req.query.nivel) filtro.nivel = req.query.nivel;
        if (req.query.instructor) filtro.instructor = req.query.instructor;
        
        // Solo mostrar cursos publicados a menos que sea el instructor
        if (!req.user || !req.user.isInstructor()) {
            filtro.estaPublicado = true;
        }

        const limit = parseInt(req.query.limit) || 10;
        const skip = parseInt(req.query.skip) || 0;
        
        const cursos = await Curso.find(filtro)
            .populate('instructor', 'usuario nombre apellido')
            .populate('categoria', 'nombre')
            .skip(skip)
            .limit(limit)
            .sort('-creadoEn');
        
        res.json(cursos);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Obtener un curso específico
router.get("/cursos/:id", async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.id)
            .populate('instructor', 'usuario nombre apellido biografia')
            .populate('categoria', 'nombre');
        
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Si el curso no está publicado, solo el instructor puede verlo
        if (!curso.estaPublicado && (!req.user || !req.user.isInstructor())) {
            return res.status(403).json({ message: "Acceso no autorizado" });
        }

        res.json(curso);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Crear un nuevo curso (solo instructores)
router.post("/cursos", auth, esInstructor, async (req, res) => {
    try {
        const curso = new Curso({
            ...req.body,
            instructor: req.user._id
        });
        
        const cursoGuardado = await curso.save();
        res.status(201).json(cursoGuardado);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Actualizar un curso (solo instructor del curso)
router.put("/cursos/:id", auth, esInstructor, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.id);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Verificar que sea el instructor del curso
        if (curso.instructor.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "No autorizado para editar este curso" });
        }

        Object.assign(curso, req.body);
        curso.actualizadoEn = Date.now();
        
        const cursoActualizado = await curso.save();
        res.json(cursoActualizado);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Eliminar un curso (solo instructor del curso o admin)
router.delete("/cursos/:id", auth, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.id);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Verificar permisos
        if (!req.user.isAdmin() && curso.instructor.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: "No autorizado para eliminar este curso" });
        }

        await curso.remove();
        res.json({ message: "Curso eliminado exitosamente" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Inscribirse en un curso
router.post("/cursos/:id/inscribirse", auth, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.id);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Verificar si ya está inscrito
        const yaInscrito = req.user.cursos_inscritos.some(c => c.curso.toString() === curso._id.toString());
        if (yaInscrito) {
            return res.status(400).json({ message: "Ya estás inscrito en este curso" });
        }

        // Agregar curso a la lista de inscritos del usuario
        req.user.cursos_inscritos.push({
            curso: curso._id,
            fecha_inscripcion: Date.now()
        });
        await req.user.save();

        // Incrementar contador de estudiantes
        curso.totalEstudiantes += 1;
        await curso.save();

        // Crear registro de progreso
        const progreso = new Progreso({
            estudiante: req.user._id,
            curso: curso._id
        });
        await progreso.save();

        res.status(201).json({ message: "Inscripción exitosa" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Cancelar inscripción en un curso
router.delete("/cursos/:id/inscribirse", auth, async (req, res) => {
    try {
        const curso = await Curso.findById(req.params.id);
        if (!curso) {
            return res.status(404).json({ message: "Curso no encontrado" });
        }

        // Buscar inscripción del usuario
        const index = req.user.cursos_inscritos.findIndex(c => c.curso.toString() === curso._id.toString());
        if (index === -1) {
            return res.status(400).json({ message: "No estás inscrito en este curso" });
        }

        // Quitar curso de la lista de inscritos del usuario
        req.user.cursos_inscritos.splice(index, 1);
        await req.user.save();

        // Decrementar contador de estudiantes (sin bajar de 0)
        if (curso.totalEstudiantes && curso.totalEstudiantes > 0) {
            curso.totalEstudiantes -= 1;
            if (curso.totalEstudiantes < 0) curso.totalEstudiantes = 0;
            await curso.save();
        }

        // Eliminar registro de progreso del estudiante para este curso
        await Progreso.deleteOne({ estudiante: req.user._id, curso: curso._id });

        res.json({ message: "Inscripción cancelada correctamente" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Obtener cursos inscritos del estudiante actual
router.get("/mis-cursos", auth, async (req, res) => {
    try {
        const user = await req.user.populate({
            path: 'cursos_inscritos.curso',
            select: 'titulo descripcion miniatura nivel duracion'
        });

        const cursos = (user.cursos_inscritos || [])
            .map(ci => ci.curso)
            .filter(c => !!c);

        res.json(cursos);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;