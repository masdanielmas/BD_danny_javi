const jwt = require('jsonwebtoken');
const User = require('../models/user');

module.exports = async (req, res, next) => {
    try {
        // Verificar si hay token en el header
        const token = req.header('Authorization')?.replace('Bearer ', '');
        if (!token) {
            return res.status(401).json({ message: "Autenticación requerida" });
        }

        // Verificar el token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findOne({ _id: decoded._id, estado: 'activo' });

        if (!user) {
            return res.status(401).json({ message: "Usuario no encontrado o inactivo" });
        }

        // Actualizar última conexión
        user.ultima_conexion = new Date();
        await user.save();

        // Agregar usuario al request
        req.user = user;
        next();
    } catch (error) {
        res.status(401).json({ message: "Token inválido o expirado" });
    }
};