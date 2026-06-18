function errorHandler(error, request, reply) {
  const statusCode = error.statusCode ?? 500

  if (statusCode === 500) {
    console.error('[Unhandled Error]', error)
  }

  reply.status(statusCode).send({
    error: error.name ?? 'Error',
    message: error.message ?? 'Error interno del servidor',
  })
}

module.exports = { errorHandler }
