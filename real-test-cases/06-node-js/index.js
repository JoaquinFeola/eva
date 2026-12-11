#!/usr/bin/env node
import { program } from 'commander'

program.name('hola').action(() => console.log('hola'))
program.parse()
