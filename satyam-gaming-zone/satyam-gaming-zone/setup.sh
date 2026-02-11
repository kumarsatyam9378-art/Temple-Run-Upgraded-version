#!/bin/bash

# SATYAM GAMING ZONE - Quick Setup Script
# This script sets up the game for development/deployment

echo "🎮 SATYAM GAMING ZONE - Setup Script"
echo "===================================="
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed!"
    echo "Download from: https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js version: $(node --version)"
echo "✅ npm version: $(npm --version)"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ Failed to install dependencies"
    exit 1
fi

echo "✅ Dependencies installed!"
echo ""

# Check if it's a fresh install
if [ ! -d "node_modules" ]; then
    echo "❌ Installation failed"
    exit 1
fi

echo "🎯 Setup Complete!"
echo ""
echo "Next steps:"
echo "1. Run development server:"
echo "   npm run dev"
echo ""
echo "2. Open browser:"
echo "   http://localhost:3000"
echo ""
echo "3. To build for production:"
echo "   npm run build"
echo "   npm start"
echo ""
echo "Happy gaming! 🏁"
