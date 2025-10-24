# apizoologico_Danny

Nota: el proyecto fue adaptado para manejar artículos de investigación en lugar de animales.

Rutas principales (prefijo /api):
- POST /api/articles         -> crear un artículo
- GET  /api/articles        -> listar artículos
- GET  /api/articles/all    -> listar todos los artículos
- GET  /api/articles/:id    -> obtener artículo por id
- PUT  /api/articles/:id    -> actualizar artículo por id
- DELETE /api/articles/:id  -> eliminar artículo por id

Para arrancar en desarrollo:
1) Crear un archivo `.env` con la variable MONGODB_URI apuntando a tu MongoDB.
2) npm install
3) npm run dev
