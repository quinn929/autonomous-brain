import matter from "gray-matter";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, unlinkSync } from "fs";
import { join } from "path";

export interface MarkdownDocument {
  frontmatter: Record<string, unknown>;
  content: string;
  filePath: string;
}

export class MarkdownStore {
  private baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = baseDir;
  }

  write(category: string, name: string, frontmatter: Record<string, unknown>, content: string): string {
    const dir = join(this.baseDir, category);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    const filePath = join(dir, `${name}.md`);
    const fileContent = matter.stringify(content, frontmatter);
    writeFileSync(filePath, fileContent, "utf-8");
    return filePath;
  }

  read(category: string, name: string): MarkdownDocument | null {
    const filePath = join(this.baseDir, category, `${name}.md`);
    if (!existsSync(filePath)) return null;

    const raw = readFileSync(filePath, "utf-8");
    const parsed = matter(raw);
    return {
      frontmatter: parsed.data as Record<string, unknown>,
      content: parsed.content,
      filePath,
    };
  }

  list(category: string): MarkdownDocument[] {
    const dir = join(this.baseDir, category);
    if (!existsSync(dir)) return [];

    const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
    return files.map((f) => {
      const name = f.replace(".md", "");
      return this.read(category, name)!;
    }).filter(Boolean);
  }

  delete(category: string, name: string): boolean {
    const filePath = join(this.baseDir, category, `${name}.md`);
    if (!existsSync(filePath)) return false;
    unlinkSync(filePath);
    return true;
  }

  search(category: string, keyword: string): MarkdownDocument[] {
    const docs = this.list(category);
    return docs.filter((doc) => {
      const inContent = doc.content.toLowerCase().includes(keyword.toLowerCase());
      const inFrontmatter = JSON.stringify(doc.frontmatter).toLowerCase().includes(keyword.toLowerCase());
      return inContent || inFrontmatter;
    });
  }

  exists(category: string, name: string): boolean {
    return existsSync(join(this.baseDir, category, `${name}.md`));
  }
}