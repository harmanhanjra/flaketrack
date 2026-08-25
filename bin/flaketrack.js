#!/usr/bin/env node
// flaketrack CLI entry point
import { run } from '../src/cli.js';
run(process.argv.slice(2));
