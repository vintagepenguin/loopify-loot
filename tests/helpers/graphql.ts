/**
 * GraphQL test helpers for executing queries and mutations
 */

export interface GraphQLResponse<T = any> {
  data?: T;
  errors?: Array<{
    message: string;
    path?: Array<string | number>;
    extensions?: any;
  }>;
}

/**
 * Execute a GraphQL query
 */
export async function executeQuery<T = any>(
  app: any,
  query: string,
  variables?: Record<string, any>
): Promise<GraphQLResponse<T>> {
  return app.graphql(query, variables);
}

/**
 * Execute a GraphQL mutation
 */
export async function executeMutation<T = any>(
  app: any,
  mutation: string,
  variables?: Record<string, any>
): Promise<GraphQLResponse<T>> {
  return app.graphql(mutation, variables);
}

/**
 * Build a GraphQL query string
 */
export function buildQuery(fields: string[], operationName?: string): string {
  const query = `
    query ${operationName ? operationName : ''} {
      ${fields.join('\n      ')}
    }
  `;
  return query;
}

/**
 * Build a GraphQL mutation string
 */
export function buildMutation(fields: string[], operationName?: string): string {
  const mutation = `
    mutation ${operationName ? operationName : ''} {
      ${fields.join('\n      ')}
    }
  `;
  return mutation;
}

