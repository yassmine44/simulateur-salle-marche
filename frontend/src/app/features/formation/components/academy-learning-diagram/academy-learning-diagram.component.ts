import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { LearningDiagram, LearningDiagramNode } from '../../models/academy-learning.models';

@Component({
  selector: 'app-academy-learning-diagram',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './academy-learning-diagram.component.html',
  styleUrl: './academy-learning-diagram.component.scss'
})
export class AcademyLearningDiagramComponent {
  @Input({ required: true }) diagram!: LearningDiagram;
  activeNodeId = '';

  ngOnChanges(): void {
    if (!this.diagram?.nodes.some(n => n.id === this.activeNodeId)) this.activeNodeId = this.diagram?.nodes[0]?.id ?? '';
  }

  get activeNode(): LearningDiagramNode | undefined { return this.diagram?.nodes.find(n => n.id === this.activeNodeId); }
  get gradientId(): string { return 'academy-line-' + this.safeDiagramId; }
  get arrowId(): string { return 'academy-arrow-' + this.safeDiagramId; }
  get safeDiagramId(): string { return (this.diagram?.id ?? 'diagram').replace(/[^a-zA-Z0-9_-]/g, '-'); }
  get gradientReference(): string { return 'url(#' + this.gradientId + ')'; }
  get arrowReference(): string { return 'url(#' + this.arrowId + ')'; }
  nodeX(index: number): number { return 32 + (index % 4) * 176; }
  nodeY(index: number): number { return 36 + Math.floor(index / 4) * 92; }
  choose(node: LearningDiagramNode): void { this.activeNodeId = node.id; }
  onKey(event: KeyboardEvent, node: LearningDiagramNode): void {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.choose(node); }
  }
}
