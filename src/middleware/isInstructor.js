const esInstructor = (req, res, next) => {
    if (!req.user || req.user.rol !== 'instructor') {
        return res.status(403).json({ message: "Acceso permitido solo para instructores" });
    }
    next();
};

module.exports = esInstructor;
