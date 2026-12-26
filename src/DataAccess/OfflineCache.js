import { departments } from '../academic.js';
import { api } from './APIClient';
export async function loadPublic(path) {
    const key = 'public:' + path;
    try {
        const data = await api(path);
        try {
            localStorage.setItem(key, JSON.stringify(data));
        } catch {}
        return { data };
    } catch (error) {
        const cached = localStorage.getItem(key);
        if (!cached) throw error;
        return { data: JSON.parse(cached), cached: true };
    }
}
export async function loadData(program) {
    const paths = [
        'programs',
        'catalog',
        'knowledge',
        'sources',
        'planning-windows',
        'program-data?program=' + program + '&year=2026-2027',
    ];
    const results = await Promise.all(paths.map(loadPublic));
    const [registry, catalog, knowledge, sources, windows, bundle] = results.map((r) => r.data);
    return {
        programs: registry.programs.filter((p) => Object.hasOwn(departments, p.id)),
        catalog,
        knowledge,
        sources,
        windows,
        bundle,
        cached: results.some((r) => r.cached),
    };
}
