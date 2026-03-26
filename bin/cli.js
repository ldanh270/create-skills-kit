#!/usr/bin/env node

import { intro, outro, multiselect, confirm, spinner, log, isCancel, cancel } from "@clack/prompts";
import degit from "degit";
import fs from "fs-extra";
import path from "path";
import os from "os";
import pc from "picocolors";

const GITHUB_REPO_PATH = "ldanh270/create-skills-kit/.agent";

const logo = pc.gray(`
 ███████╗██╗  ██╗██╗██╗     ██╗     ███████╗
 ██╔════╝██║ ██╔╝██║██║     ██║     ██╔════╝
 ███████╗█████╔╝ ██║██║     ██║     ███████╗
 ╚════██║██╔═██╗ ██║██║     ██║     ╚════██║
 ███████║██║  ██╗██║███████╗███████╗███████║
 ╚══════╝╚═╝  ╚═╝╚═╝╚══════╝╚══════╝╚══════╝
`);

// Hàm tự động thêm các thư mục root vào .gitignore (Chạy ngầm, không in log)
function updateGitignore(selectedPaths) {
	const gitignorePath = path.join(process.cwd(), ".gitignore");
	const rootIgnores = new Set();

	selectedPaths.forEach((p) => {
		// Chỉ lấy phần root của thư mục (VD: '.cursor/rules' -> '.cursor')
		const root = p.split("/")[0];
		rootIgnores.add(root);
	});

	if (fs.existsSync(gitignorePath)) {
		let content = fs.readFileSync(gitignorePath, "utf8");
		const lines = content.split("\n").map((l) => l.trim());
		let appendText = "";

		rootIgnores.forEach((root) => {
			// Kiểm tra xem đã có thư mục này trong file chưa (kể cả dạng .cursor hay .cursor/)
			if (!lines.includes(root) && !lines.includes(`${root}/`)) {
				appendText += `\n${root}`;
			}
		});

		if (appendText) {
			// Sửa lỗi dính dòng nếu cuối file hiện tại không có ký tự \n
			if (content.length > 0 && !content.endsWith("\n")) {
				appendText = "\n" + appendText;
			}
			fs.appendFileSync(gitignorePath, appendText);
		}
	} else {
		// Tạo mới nếu chưa có .gitignore
		const content = Array.from(rootIgnores).join("\n") + "\n";
		fs.writeFileSync(gitignorePath, content);
	}
}

async function main() {
	console.log(logo);
	intro(pc.bgCyan(pc.black(" skills ")));

	log.step(`Source: https://github.com/${GITHUB_REPO_PATH}`);

	// 1. Interactive IDE Selection (Multi-select)
	const selectedIDEs = await multiselect({
		message: "Which agents do you want to install to?",
		options: [
			{ value: ".agents/skills", label: "Antigravity", hint: "(.agents/skills)" },

			// Nhóm IDE tích hợp AI nổi bật
			{ value: ".cursor/rules", label: "Cursor IDE", hint: "(.cursor/rules)" },
			{ value: ".windsurf", label: "Windsurf", hint: "(.windsurf)" },

			// Nhóm Extension / Plugin nổi tiếng
			{
				value: "cline_docs/skills",
				label: "Cline",
				hint: "(cline_docs/skills) — VS Code Extension",
			},
			{ value: ".github/copilot", label: "GitHub Copilot", hint: "(.github/copilot)" },

			// Nhóm CLI AI Agents (Chạy Terminal)
			{ value: ".claude", label: "Claude Code", hint: "(.claude) — Anthropic CLI" },
			{ value: ".aider", label: "Aider", hint: "(.aider) — AI Pair Programming" },
			{ value: ".goose/skills", label: "Goose", hint: "(.goose/skills) — Block Open Source Agent" },

			// Nhóm Terminal có AI
			{ value: ".warp/agents", label: "Warp Terminal", hint: "(.warp/agents)" },
		],
		required: true,
	});

	// Handle Ctrl+C gracefully
	if (isCancel(selectedIDEs)) {
		cancel("Operation cancelled.");
		process.exit(0);
	}

	// 2. Fetch from GitHub to a temporary directory
	const tmpDir = path.join(os.tmpdir(), "ldanh-skills-kit");
	const s = spinner();

	s.start("Connecting to GitHub and downloading source code...");
	try {
		if (fs.existsSync(tmpDir)) fs.removeSync(tmpDir);

		const emitter = degit(GITHUB_REPO_PATH, { cache: false, force: true });
		await emitter.clone(tmpDir);
		s.stop("Repository cloned successfully");
	} catch (err) {
		s.stop("Failed to download source code");
		log.error(pc.red(err.message));
		cancel("Please check your GitHub repository path or ensure it is set to Public.");
		process.exit(1);
	}

	// 3. Process each selected target directory
	for (const dirName of selectedIDEs) {
		const targetDir = path.join(process.cwd(), dirName);

		// Overwrite protection
		if (fs.existsSync(targetDir)) {
			const shouldOverwrite = await confirm({
				message: `Directory ${pc.yellow(dirName)} already exists. Do you want to overwrite it?`,
				initialValue: false,
			});

			if (isCancel(shouldOverwrite)) {
				cancel("Operation cancelled.");
				process.exit(0);
			}

			if (!shouldOverwrite) {
				log.warn(`Skipped installation for ${pc.yellow(dirName)}`);
				continue;
			}
			fs.removeSync(targetDir);
		}

		// Copy from temp folder to the target project directory
		s.start(`Installing to ${dirName}...`);
		fs.copySync(tmpDir, targetDir);
		s.stop(`Successfully installed to ${pc.green(dirName)}`);
	}

	// 4. Cleanup and Exit
	fs.removeSync(tmpDir);

	// Tự động thêm vào gitignore (không in log ra ngoài)
	updateGitignore(selectedIDEs);

	outro(pc.green("Done! Agent skills are ready in your project. 🚀"));
}

main();
