const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const mongoose = require("mongoose");
require('dotenv').config();

// Importación de rutas
const authRoutes = require("./routes/authentication");
const articleRoutes = require("./routes/article");
const courseRoutes = require("./routes/courses");
const lessonRoutes = require("./routes/lessons");
const userRoutes = require("./routes/users");
const categoryRoutes = require("./routes/categories");

const app = express();
const port = process.env.PORT || 3000;

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001,http://localhost:5173')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);

const options = {
    origin: (origin, callback) => {
        // Allow requests with no Origin (non-browser, curl, same-origin)
        if (!origin) return callback(null, true);
        // In non-production, allow all origins to simplify local dev
        if (process.env.NODE_ENV !== 'production') return callback(null, true);
        // In production, only allow explicit origins
        if (allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
};

app.use(cors(options));


// Middlewares
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Configuración de seguridad básica
app.use((req, res, next) => {
    res.header('X-Frame-Options', 'DENY');
    res.header('X-Content-Type-Options', 'nosniff');
    res.header('X-XSS-Protection', '1; mode=block');
    next();
});

// Logging detallado en desarrollo: request y response
if (process.env.NODE_ENV === 'development') {
    app.use((req, res, next) => {
        const startedAt = Date.now();
        const safeHeaders = { ...req.headers };
        if (safeHeaders.authorization) {
            safeHeaders.authorization = '***';
        }

        // Log de la solicitud
        try {
            // Evitar imprimir buffers grandes
            const bodyPreview = typeof req.body === 'object' ? req.body : String(req.body || '');
            const queryPreview = req.query;
            console.log('[REQ]', req.method, req.originalUrl, '\nHeaders:', safeHeaders, '\nQuery:', queryPreview, '\nBody:', bodyPreview);
        } catch (_) {}

        // Interceptar respuesta
        const originalJson = res.json.bind(res);
        const originalSend = res.send.bind(res);
        let responseBody;

        res.json = (data) => {
            responseBody = data;
            return originalJson(data);
        };

        res.send = (data) => {
            responseBody = data;
            return originalSend(data);
        };

        res.on('finish', () => {
            try {
                const duration = Date.now() - startedAt;
                const status = res.statusCode;
                const isError = status >= 400;
                const tag = isError ? '[RES][ERROR]' : '[RES]';
                console.log(tag, req.method, req.originalUrl, '->', status, `${duration}ms`, '\nBody:', responseBody);
            } catch (_) {}
        });

        next();
    });
}

// Rutas
app.use("/api", authRoutes);
app.use("/api", articleRoutes);
app.use("/api", courseRoutes);
app.use("/api", lessonRoutes);
app.use("/api", userRoutes);
app.use("/api", categoryRoutes);

// Manejo de errores global
app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (process.env.NODE_ENV === 'development') {
        console.error('[ERROR]', req.method, req.originalUrl, '->', status, '\nMessage:', err.message, '\nStack:', err.stack);
    } else {
        console.error(err.stack);
    }

    const payload = {
        message: status >= 500 ? '¡Ops! Algo salió mal' : (err.message || 'Solicitud inválida'),
    };

    if (process.env.NODE_ENV === 'development') {
        payload.error = {
            name: err.name,
            message: err.message,
            stack: err.stack,
        };
    }

    res.status(status).json(payload);
});

// Ruta no encontrada
app.use((req, res) => {
    res.status(404).json({ message: "Ruta no encontrada" });
});

// Conexión a la base de datos
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("Conexión a MongoDB establecida");
        // Iniciar servidor solo después de conectar a la BD
        app.listen(port, () => {
            console.log(`Servidor corriendo en http://localhost:${port}`);
        });
    })
    .catch((error) => {
        console.error("Error conectando a MongoDB:", error);
        process.exit(1);
    });


