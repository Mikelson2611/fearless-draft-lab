// Snapshot of Riot Data Dragon champion list (public static data) -> data/champions.json
import { writeFileSync, mkdirSync } from 'node:fs';
const ver = (await (await fetch('https://ddragon.leagueoflegends.com/api/versions.json')).json())[0];
const j = await (await fetch('https://ddragon.leagueoflegends.com/cdn/' + ver + '/data/en_US/champion.json')).json();
const champs = Object.values(j.data).map((c) => ({ id: c.id, name: c.name, tags: c.tags, img: c.image.full })).sort((a, b) => a.name.localeCompare(b.name));
mkdirSync('data', { recursive: true });
writeFileSync('data/champions.json', JSON.stringify({ version: ver, champs }));
console.log('champions', champs.length, 'version', ver);
