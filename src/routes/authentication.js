const bcrypt = require("bcrypt");
const express = require("express");
const jwt = require('jsonwebtoken');
const PDFDocument = require('pdfkit');
const router = express.Router();
const User = require("../models/user");
const Progreso = require("../models/progress");
const Curso = require("../models/course");
const Leccion = require("../models/lesson");
const auth = require('../middleware/auth');

// Función auxiliar para crear usuarios
async function crearUsuario(req, res, rolForzado) {
    try {
        const { usuario, correo, clave, nombre, apellido, pais } = req.body;

        const existingUser = await User.findOne({ correo });
        if (existingUser) {
            return res.status(400).json({ message: "El correo ya está registrado" });
        }

        const user = new User({
            usuario,
            correo,
            clave,
            nombre,
            apellido,
            rol: rolForzado || req.body.rol || 'estudiante',
            pais
        });

        user.clave = await user.encryptClave(user.clave);
        await user.save();

        const token = jwt.sign(
            { _id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        return res.status(201).json({
            message: "Usuario registrado exitosamente",
            token,
            user: {
                id: user._id,
                usuario: user.usuario,
                correo: user.correo,
                nombre: user.nombre,
                apellido: user.apellido,
                rol: user.rol
            }
        });
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
}

// Registro genérico (mantener compatibilidad)
router.post('/signup', async (req, res) => {
    return crearUsuario(req, res, null);
});

// Registro específico de estudiante
router.post('/signup-estudiante', async (req, res) => {
    return crearUsuario(req, res, 'estudiante');
});

// Registro específico de profesor/instructor
router.post('/signup-profesor', async (req, res) => {
    return crearUsuario(req, res, 'instructor');
});

// Inicio de sesión
router.post("/login", async (req, res) => {
    try {
        const usuario = (req.body.usuario || '').toString().trim();
        const password = (req.body.password || '').toString();

        console.log("Usuario:", usuario);
        console.log("Contraseña:", password);

        // Validar campos requeridos
        if (!usuario || !password) {
            return res.status(400).json({ message: "Usuario y contraseña son requeridos" });
        }

        // Buscar usuario por nombre de usuario
        const user = await User.findOne({ usuario });
        if (!user) {
            return res.status(400).json({ message: "Credenciales inválidas" });
        }

        // Verificar estado del usuario
        if (user.estado !== 'activo') {
            return res.status(403).json({ message: "Cuenta desactivada. Contacte al soporte." });
        }

        // Verificar contraseña
        const validPassword = await user.validatePassword(password);
        if (!validPassword) {
            return res.status(400).json({ message: "Credenciales inválidas" });
        }

        // Generar token JWT
        const token = jwt.sign(
            { _id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        // Actualizar última conexión
        user.ultima_conexion = new Date();
        await user.save();

        res.json({
            token,
            user: {
                id: user._id,
                usuario: user.usuario,
                correo: user.correo,
                nombre: user.nombre,
                apellido: user.apellido,
                rol: user.rol,
                avatar: user.avatar
            }
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Descargar certificado en PDF para un curso específico (ruta pública para facilitar descarga/imresión)
router.get("/estudiante/certificados/:cursoId/pdf", async (req, res) => {
    try {
        const cursoId = req.params.cursoId;

        const progreso = await Progreso.findOne({
            curso: cursoId,
            "certificado.emitido": true
        }).populate("curso", "titulo").populate("estudiante", "nombre apellido");

        if (!progreso || !progreso.curso || !progreso.estudiante) {
            return res.status(404).json({ message: "Certificado no encontrado para este curso" });
        }
        const est = progreso.estudiante;
        const estudianteNombre = `${est.nombre || ''} ${est.apellido || ''}`.trim() || est.usuario || 'Estudiante';
        const cursoTitulo = progreso.curso.titulo || 'Curso';
        const fecha = new Date(progreso.certificado?.fecha_emision || Date.now()).toLocaleDateString();

        res.setHeader('Content-Type', 'application/pdf');
        // Forzar descarga del archivo para que el estudiante pueda abrirlo con su visor de PDF e imprimirlo
        res.setHeader('Content-Disposition', `attachment; filename="certificado-${cursoTitulo}.pdf"`);

        const doc = new PDFDocument({ size: 'A4', margin: 50 });
        doc.pipe(res);

        // Fondo simple
        doc.rect(0, 0, doc.page.width, doc.page.height).fill('#f3f4f6');
        doc.fillColor('#111827');

        // Título principal
        doc.fontSize(24).font('Helvetica-Bold').text('CERTIFICADO DE FINALIZACIÓN', {
            align: 'center',
            underline: false
        });

        doc.moveDown(2);

        // Nombre del estudiante
        doc.fontSize(14).font('Helvetica').fillColor('#111827').text('Se certifica que', {
            align: 'center'
        });

        doc.moveDown(1);

        doc.fontSize(22).font('Helvetica-Bold').fillColor('#10b981').text(estudianteNombre, {
            align: 'center'
        });

        doc.moveDown(1.5);

        // Mensaje motivante con el nombre del curso
        doc.fontSize(13).font('Helvetica').fillColor('#111827').text(
            `ha completado satisfactoriamente el curso "${cursoTitulo}" demostrando disciplina, constancia y compromiso con su aprendizaje.`,
            {
                align: 'center',
                width: doc.page.width - 100
            }
        );

        doc.moveDown(1.5);

        doc.fontSize(12).font('Helvetica').fillColor('#4b5563').text(
            'Este logro refleja un avance importante en su desarrollo profesional y académico. ¡Sigue construyendo tu futuro con cada nuevo conocimiento que adquieres!',
            {
                align: 'center',
                width: doc.page.width - 100
            }
        );

        doc.moveDown(2);

        doc.fontSize(12).font('Helvetica').fillColor('#4b5563').text(`Fecha de emisión: ${fecha}`, {
            align: 'center'
        });

        doc.moveDown(4);

        const firmaY = doc.y;
        doc.moveTo(120, firmaY).lineTo(280, firmaY).stroke('#9ca3af');
        doc.moveTo(doc.page.width - 280, firmaY).lineTo(doc.page.width - 120, firmaY).stroke('#9ca3af');

        doc.fontSize(10).fillColor('#6b7280');
        doc.text('Instructor', 120, firmaY + 5, { width: 160, align: 'center' });
        doc.text('Plataforma de cursos', doc.page.width - 280, firmaY + 5, { width: 160, align: 'center' });

        doc.end();
    } catch (error) {
        console.error('Error generando certificado PDF:', error);
        res.status(500).json({ message: 'No se pudo generar el certificado' });
    }
});

// Obtener perfil del usuario actual
router.get("/profile", auth, async (req, res) => {
    try {
        const user = await User.findById(req.user._id)
            .select('-clave')
            .populate('cursos_inscritos.curso', 'titulo miniatura')
            .populate('cursos_creados', 'titulo miniatura totalEstudiantes');
        
        res.json(user);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Actualizar perfil
router.put("/profile", auth, async (req, res) => {
    try {
        const updates = {
            nombre: req.body.nombre,
            apellido: req.body.apellido,
            biografia: req.body.biografia,
            pais: req.body.pais,
            avatar: req.body.avatar,
            redes_sociales: req.body.redes_sociales,
            preferencias: req.body.preferencias
        };

        const user = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updates },
            { new: true, runValidators: true }
        ).select('-clave');

        res.json(user);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Cambiar contraseña
router.post("/change-password", auth, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        // Verificar contraseña actual
        const validPassword = await req.user.validatePassword(currentPassword);
        if (!validPassword) {
            return res.status(400).json({ message: "Contraseña actual incorrecta" });
        }

        // Actualizar contraseña
        req.user.clave = await req.user.encryptClave(newPassword);
        await req.user.save();

        res.json({ message: "Contraseña actualizada exitosamente" });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Resumen de progreso del estudiante (dashboard)
router.get("/estudiante/dashboard", auth, async (req, res) => {
    try {
        const progresos = await Progreso.find({ estudiante: req.user._id })
            .populate("curso", "titulo miniatura nivel duracion")
            .populate("ultima_leccion", "titulo");

        const totalCursosInscritos = progresos.length;
        const cursosCompletados = progresos.filter(p => p.progreso_general === 100).length;
        const cursosEnCurso = progresos.filter(p => p.progreso_general > 0 && p.progreso_general < 100).length;

        // Ordenar por actualización para obtener los más recientes
        const ultimosCursos = progresos
            .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
            .slice(0, 5)
            .map(p => ({
                cursoId: p.curso?._id,
                titulo: p.curso?.titulo,
                miniatura: p.curso?.miniatura,
                nivel: p.curso?.nivel,
                duracion: p.curso?.duracion,
                progreso: p.progreso_general,
                ultimaLeccion: p.ultima_leccion ? {
                    id: p.ultima_leccion._id,
                    titulo: p.ultima_leccion.titulo
                } : null
            }));

        res.json({
            resumen: {
                totalCursosInscritos,
                cursosEnCurso,
                cursosCompletados
            },
            ultimosCursos
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Certificados del estudiante
router.get("/estudiante/certificados", auth, async (req, res) => {
    try {
        const progresos = await Progreso.find({
            estudiante: req.user._id,
            "certificado.emitido": true
        }).populate("curso", "titulo miniatura duracion nivel");

        const baseUrl = `http://localhost:${process.env.PORT || 3000}`;

        const certificados = progresos.map(p => {
            const cursoId = p.curso?._id;
            const certificadoUrl = cursoId
                ? `${baseUrl}/api/estudiante/certificados/${cursoId}/pdf`
                : null;

            return {
                cursoId,
                titulo: p.curso?.titulo,
                miniatura: p.curso?.miniatura,
                nivel: p.curso?.nivel,
                duracion: p.curso?.duracion,
                fechaEmision: p.certificado?.fecha_emision,
                certificadoUrl
            };
        });

        res.json({ certificados });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Actividad reciente del estudiante
router.get("/estudiante/actividad", auth, async (req, res) => {
    try {
        // Cargar usuario con cursos inscritos
        const user = await User.findById(req.user._id)
            .populate("cursos_inscritos.curso", "titulo miniatura");

        const progresos = await Progreso.find({ estudiante: req.user._id })
            .populate("curso", "titulo")
            .populate("lecciones_completadas.leccion", "titulo");

        const eventos = [];

        // Inscripciones
        (user.cursos_inscritos || []).forEach(ci => {
            if (!ci.curso) return;
            eventos.push({
                tipo: "inscripcion",
                fecha: ci.fecha_inscripcion || ci.createdAt || user.createdAt,
                curso: {
                    id: ci.curso._id,
                    titulo: ci.curso.titulo,
                    miniatura: ci.curso.miniatura
                }
            });
        });

        // Lecciones completadas y certificados
        progresos.forEach(p => {
            const cursoBase = {
                id: p.curso?._id,
                titulo: p.curso?.titulo
            };

            (p.lecciones_completadas || []).forEach(lc => {
                if (!lc.completada || !lc.leccion) return;
                eventos.push({
                    tipo: "leccion_completada",
                    fecha: lc.fecha_completado || p.updatedAt,
                    curso: cursoBase,
                    leccion: {
                        id: lc.leccion._id,
                        titulo: lc.leccion.titulo
                    }
                });
            });

            if (p.certificado && p.certificado.emitido) {
                eventos.push({
                    tipo: "certificado",
                    fecha: p.certificado.fecha_emision || p.updatedAt,
                    curso: cursoBase,
                    certificadoUrl: p.certificado.url
                });
            }
        });

        eventos.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

        res.json({ actividad: eventos });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
