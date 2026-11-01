import { searchWeb, ExaRequestError } from '../tools/exa.mjs';

const args = process.argv.slice(2);
if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
  console.log('Usage: npm run --silent exa:search -- "your research query"');
  console.log('Reads EXA_API_KEY from the environment or the ignored project .env file.');
} else {
  try {
    const result = await searchWeb(args.join(' '));
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error(error instanceof ExaRequestError ? error.message : 'Exa search failed.');
    process.exitCode = 1;
  }
}
