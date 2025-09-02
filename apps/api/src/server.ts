#!/usr/bin/env node

/**
 * APEnt Backend Bootstrap Script
 * This script starts the APEnt API server with authentication, RBAC, and PostgreSQL schema
 */

import 'dotenv/config';
import app from './index';

console.log('🚀 Starting APEnt Backend Server...');
console.log('=====================================');
console.log(`📅 Timestamp: ${new Date().toISOString()}`);
console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
console.log(`🔧 Node.js Version: ${process.version}`);
console.log('=====================================');

// The server startup logic is in index.ts
// This file just acts as the entry point
