#!/usr/bin/env node
import { type Project, register, unregister } from '../core/registry.js';

const [command, json] = process.argv.slice(2);

if (command === 'register') await register(JSON.parse(json as string) as Project);
else if (command === 'unregister') await unregister(JSON.parse(json as string) as Project);
else console.error(`Usage: hangar18 register|unregister '{"name": "invoicer", "path": "/srv/projects/invoicer"}'`);
