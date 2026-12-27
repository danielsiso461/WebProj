export async function api(path, body, revision) {
    const response = await fetch(
        '/api/' + path,
        body === undefined
            ? {}
            : {
                  method: 'POST',
                  headers: {
                      'Content-Type': 'application/json',
                      ...(revision ? { 'If-Match': revision } : {}),
                  },
                  body: JSON.stringify(body),
              },
    );
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'error');
    return result;
}
