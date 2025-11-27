const express = require("express");
const router = express.Router();
const User = require("../models/user");
const Curso = require("../models/course");

// ✅ Listar todos los usuarios
router.get("/usuarios", async (req, res) => {
    try {
        const users = await User.find().select("usuario correo nombre apellido rol");
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// ✅ Crear nuevo usuario
router.post("/usuarios", async (req, res) => {
    try {
        const { usuario, correo, nombre, apellido, rol, clave } = req.body;

        const nuevoUsuario = new User({
            usuario,
            correo,
            nombre,
            apellido,
            rol,
            clave,
        });

        await nuevoUsuario.save();
        res.status(201).json({ message: "Usuario creado correctamente", user: nuevoUsuario });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// ✅ Eliminar usuario por ID
router.delete("/usuarios/:id", async (req, res) => {
    try {
        const user = await User.findByIdAndDelete(req.params.id);
        if (!user) {
            return res.status(404).json({ message: "Usuario no encontrado" });
        }
        res.json({ message: "Usuario eliminado correctamente" });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;

// Obtener cursos inscritos de un usuario específico
router.get("/usuarios/:id/cursos-inscritos", async (req, res) => {
    try {
        const user = await User.findById(req.params.id).populate({
            path: 'cursos_inscritos.curso',
            select: 'titulo descripcion miniatura nivel duracion'
        });

        if (!user) {
            return res.status(404).json({ message: 'Usuario no encontrado' });
        }

        const cursos = (user.cursos_inscritos || [])
            .map(ci => ci.curso)
            .filter(c => !!c);

        res.json(cursos);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});
