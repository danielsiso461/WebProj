export async function api(path, body) {
    const response = await fetch(
        '/api/' + path,
        body === undefined
            ? {}
            : {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(body),
              },
    );
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'error');
    return result;
}
