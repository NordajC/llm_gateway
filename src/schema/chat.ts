export const chatSchema = {
  body: {
    type: 'object',
    required: ['messages'], // 'stream' is optional, so it's not in this list
    properties: {
      model: { type: 'string' },
      messages: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['role', 'content'],
          properties: {
            role: { type: 'string', enum: ['system', 'user', 'assistant'] },
            content: { type: 'string', minLength: 1 }
          }
        }
      },
      // This is where the 'stream' flag lives
      stream: { type: 'boolean', default: false } 
    }
  }
};