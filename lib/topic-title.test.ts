import { describe, expect, it } from "vitest";
import { BookOpen } from "lucide-react";
import { ALL_TOPIC_TYPES } from "@/components/atoms/TopicTypeBadge";
import { COURSES } from "@/lib/courses";
import { allCourses } from "@/lib/data";
import { flattenOutline } from "@/lib/courses/outline";
import { topicTypeIcon } from "@/lib/icons";
import { SIX_SIGMA } from "@/lib/courses/sample-page";
import type { CourseDetail } from "@/lib/platform/course-detail";
import { hasGluedTypePrefix, hasQuestionCountSuffix, stripTypePrefix } from "./topic-title";

describe("topic title vs content-type badge", () => {
  it("treats a colon after the type label as a glued prefix", () => {
    expect(hasGluedTypePrefix("Reading: Hierarchy in mockups")).toBe(true);
    expect(hasGluedTypePrefix("Video: History and origins")).toBe(true);
    expect(hasGluedTypePrefix("Practice Quiz: Define and measure")).toBe(true);
    expect(hasGluedTypePrefix("Graded Quiz: control charts")).toBe(true);
    expect(hasGluedTypePrefix("Lab: Process capability in Python")).toBe(true);
    expect(hasGluedTypePrefix("Final Project: build your DMAIC control plan")).toBe(true);
    expect(hasGluedTypePrefix("Activity: Reading the Signal")).toBe(true);
  });

  it("leaves a title that merely talks about the type", () => {
    expect(hasGluedTypePrefix("Reading a threat report critically")).toBe(false);
    expect(hasGluedTypePrefix("Video advertising: skippable, in-feed and connected TV")).toBe(false);
    expect(hasGluedTypePrefix("What is Six Sigma?")).toBe(false);
    expect(hasGluedTypePrefix("Final project brief: an integrated campaign plan")).toBe(false);
    expect(hasGluedTypePrefix("Capstone Project: AI-First Marketing System")).toBe(false);
  });

  it("strips a glued type prefix and a question-count suffix, and leaves a real title", () => {
    expect(stripTypePrefix("Graded Quiz: Research foundations")).toBe("Research foundations");
    expect(stripTypePrefix("Reading a threat report critically")).toBe("Reading a threat report critically");
    expect(stripTypePrefix("Capstone Project: AI-First Marketing System")).toBe(
      "Capstone Project: AI-First Marketing System",
    );
    expect(stripTypePrefix("Quiz (2 Questions)")).toBe("Quiz");
  });

  it("flags a question-count suffix on the title", () => {
    expect(hasQuestionCountSuffix("Define and measure (1 Question)")).toBe(true);
    expect(hasQuestionCountSuffix("Define and measure (3 Questions)")).toBe(true);
    expect(hasQuestionCountSuffix("Define and measure")).toBe(false);
  });
});

function assertClean(title: string, where: string) {
  expect(hasGluedTypePrefix(title), `${where}: "${title}"`).toBe(false);
  expect(hasQuestionCountSuffix(title), `${where}: "${title}"`).toBe(false);
}

function assertPage(page: CourseDetail) {
  for (const mod of page.modules) {
    for (const lesson of mod.lessons ?? []) {
      for (const topic of lesson.topics) {
        assertClean(topic.title, `${page.slug} outline ${topic.id}`);
      }
    }
  }
  for (const section of page.progressTab.grade.sections) {
    for (const item of section.items) {
      assertClean(item.title, `${page.slug} grade`);
    }
  }
  for (const item of page.upcomingDates.items) {
    assertClean(item.title, `${page.slug} upcoming`);
  }
}

describe("prototype titles", () => {
  it("keeps the type off every topic title in the player", () => {
    for (const course of allCourses) {
      for (const topic of flattenOutline(course)) {
        assertClean(topic.title, `${course.slug} ${topic.id}`);
      }
    }
  });

  it("keeps the type off Course Detail topic rows and grade items", () => {
    assertPage(SIX_SIGMA);
    for (const { page } of COURSES) assertPage(page);
  });

  it("gives every content type a badge icon of its own", () => {
    for (const type of ALL_TOPIC_TYPES) {
      const icon = topicTypeIcon(type);
      expect(icon, type).toBeTruthy();
      if (type !== "Reading") expect(icon, type).not.toBe(BookOpen);
    }
  });
});
