export class ErrorMiddleware {
  static handle(err: any) {
    console.error('[API Error Middleware]:', err)
    return {
      success: false,
      error: err.message || 'Internal Server Error',
      statusCode: err.statusCode || 500
    }
  }
}
