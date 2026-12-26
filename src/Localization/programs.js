const names = {
    'bsc-civil': ['Civil engineering', 'الهندسة المدنية'],
    'bsc-bio': ['Biotechnology engineering', 'هندسة التكنولوجيا الحيوية'],
    'bsc-elec': ['Electrical and electronics engineering', 'هندسة الكهرباء والإلكترونيات'],
    'bsc-mech': ['Mechanical engineering', 'الهندسة الميكانيكية'],
    'bsc-software2': ['Information systems engineering', 'هندسة نظم المعلومات'],
    'bsc-software': ['Software engineering', 'هندسة البرمجيات'],
    'bsc-ind': ['Industrial engineering and management', 'الهندسة الصناعية والإدارة'],
    'bsc3-software': ['Computer science', 'علوم الحاسوب'],
    'bsc-math': ['Applied mathematics', 'الرياضيات التطبيقية'],
    'bsc-elec-mech': ['Electrical and mechanical engineering', 'هندسة الكهرباء والميكانيكا'],
    'bsc-elec-math': ['Electrical engineering and mathematics', 'الهندسة الكهربائية والرياضيات'],
    'msc-bio': ['Biotechnology', 'التكنولوجيا الحيوية'],
    'msc-ind2': ['Systems engineering', 'هندسة النظم'],
    'msc-software': ['Software engineering', 'هندسة البرمجيات'],
    'msc-ind': ['Industrial engineering and management', 'الهندسة الصناعية والإدارة'],
};
export function localizedPrograms(programs, lang) {
    return programs.map((p) => ({
        ...p,
        name: lang === 'he' ? p.name : names[p.id]?.[lang === 'ar' ? 1 : 0] || p.name,
        degreeLevel: p.degreeLevel === 'bsc' ? 'B.Sc.' : 'M.Sc.',
    }));
}
