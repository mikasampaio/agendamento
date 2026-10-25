import { constants } from 'node:fs';
import { access, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
for (const folder of ['infra', 'apps/api', 'apps/web', 'apps/mobile']) {
  const target = new URL(`${folder}/.env`, root);
  try {
    await access(target);
    console.log(`Mantido: ${folder}/.env`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await copyFile(
      fileURLToPath(new URL(`${folder}/.env.example`, root)),
      fileURLToPath(target),
      constants.COPYFILE_EXCL,
    );
    console.log(`Criado: ${folder}/.env`);
  }
}
