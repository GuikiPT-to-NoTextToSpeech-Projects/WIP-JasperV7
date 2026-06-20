#!/usr/bin/env node

const path = require('node:path');
const ts = require('typescript');

const projectPath = path.resolve(process.cwd(), process.argv[2] ?? 'tsconfig.json');
const config = ts.readConfigFile(projectPath, ts.sys.readFile);

if (config.error) {
	printDiagnostics([config.error]);
	process.exit(1);
}

const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(projectPath), { noEmit: true }, projectPath);

if (parsed.errors.length) {
	printDiagnostics(parsed.errors);
	process.exit(1);
}

const program = ts.createProgram({ rootNames: parsed.fileNames, options: parsed.options });
const checker = program.getTypeChecker();
const reports = new Map();

for (const sourceFile of program.getSourceFiles()) {
	if (sourceFile.isDeclarationFile) continue;
	visit(sourceFile, sourceFile);
}

if (reports.size === 0) {
	console.log('No deprecated API usage found.');
	process.exit(0);
}

console.error(`Found ${reports.size} deprecated API usage${reports.size === 1 ? '' : 's'}:`);
for (const report of reports.values()) {
	console.error(`${report.file}:${report.line}:${report.character} - ${report.name} is deprecated${report.message ? `: ${report.message}` : '.'}`);
}

process.exit(1);

function visit(node, sourceFile) {
	if (ts.isIdentifier(node) && !isDeclarationName(node)) reportIfDeprecated(node, sourceFile);
	ts.forEachChild(node, (child) => visit(child, sourceFile));
}

function reportIfDeprecated(node, sourceFile) {
	const callExpression = getCallExpressionForName(node);
	if (callExpression) {
		const signatureTag = getDeprecatedSignatureTag(checker.getResolvedSignature(callExpression));
		if (signatureTag) report(node, sourceFile, signatureTag);
		return;
	}

	const symbol = checker.getSymbolAtLocation(node);
	const tag = getDeprecatedTag(symbol);
	if (!tag) return;
	report(node, sourceFile, tag);
}

function report(node, sourceFile, tag) {
	const start = node.getStart(sourceFile);
	const position = sourceFile.getLineAndCharacterOfPosition(start);
	const file = path.relative(process.cwd(), sourceFile.fileName).replaceAll(path.sep, '/');
	const key = `${sourceFile.fileName}:${start}:${node.getText(sourceFile)}`;

	reports.set(key, {
		file,
		line: position.line + 1,
		character: position.character + 1,
		name: node.getText(sourceFile),
		message: getTagText(tag)
	});
}

function getCallExpressionForName(node) {
	if (ts.isCallExpression(node.parent) && node.parent.expression === node) return node.parent;
	if (!ts.isPropertyAccessExpression(node.parent) || node.parent.name !== node) return null;
	if (!ts.isCallExpression(node.parent.parent) || node.parent.parent.expression !== node.parent) return null;
	return node.parent.parent;
}

function getDeprecatedSignatureTag(signature) {
	if (!signature || typeof signature.getJsDocTags !== 'function') return null;
	return signature.getJsDocTags().find((current) => current.name === 'deprecated') ?? null;
}

function getDeprecatedTag(symbol) {
	if (!symbol) return null;

	for (const candidate of getCandidateSymbols(symbol)) {
		const tags = typeof candidate.getJsDocTags === 'function' ? candidate.getJsDocTags(checker) : [];
		const tag = tags.find((current) => current.name === 'deprecated');
		if (tag) return tag;
	}

	return null;
}

function getCandidateSymbols(symbol) {
	if ((symbol.flags & ts.SymbolFlags.Alias) === 0) return [symbol];

	try {
		return [symbol, checker.getAliasedSymbol(symbol)];
	} catch {
		return [symbol];
	}
}

function getTagText(tag) {
	if (!tag.text) return '';
	if (Array.isArray(tag.text))
		return tag.text
			.map((part) => part.text)
			.join('')
			.trim();
	return String(tag.text).trim();
}

function isDeclarationName(node) {
	const parent = node.parent;

	return (
		(ts.isBindingElement(parent) && parent.name === node) ||
		(ts.isClassDeclaration(parent) && parent.name === node) ||
		(ts.isEnumDeclaration(parent) && parent.name === node) ||
		(ts.isEnumMember(parent) && parent.name === node) ||
		(ts.isFunctionDeclaration(parent) && parent.name === node) ||
		(ts.isImportClause(parent) && parent.name === node) ||
		(ts.isImportSpecifier(parent) && parent.name === node) ||
		(ts.isInterfaceDeclaration(parent) && parent.name === node) ||
		(ts.isMethodDeclaration(parent) && parent.name === node) ||
		(ts.isMethodSignature(parent) && parent.name === node) ||
		(ts.isModuleDeclaration(parent) && parent.name === node) ||
		(ts.isParameter(parent) && parent.name === node) ||
		(ts.isNamespaceImport(parent) && parent.name === node) ||
		(ts.isPropertyDeclaration(parent) && parent.name === node) ||
		(ts.isPropertySignature(parent) && parent.name === node) ||
		(ts.isTypeAliasDeclaration(parent) && parent.name === node) ||
		(ts.isTypeParameterDeclaration(parent) && parent.name === node) ||
		(ts.isVariableDeclaration(parent) && parent.name === node)
	);
}

function printDiagnostics(diagnostics) {
	const host = {
		getCanonicalFileName: (fileName) => fileName,
		getCurrentDirectory: process.cwd,
		getNewLine: () => ts.sys.newLine
	};

	console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, host));
}
