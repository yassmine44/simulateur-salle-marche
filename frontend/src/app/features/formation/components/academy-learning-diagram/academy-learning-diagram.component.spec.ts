import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AcademyLearningDiagramComponent } from './academy-learning-diagram.component';

describe('AcademyLearningDiagramComponent', () => {
  let fixture: ComponentFixture<AcademyLearningDiagramComponent>;
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AcademyLearningDiagramComponent] }).compileComponents();
    fixture = TestBed.createComponent(AcademyLearningDiagramComponent);
    fixture.componentInstance.diagram = { id: 'risk-flow', title: 'Dimensionner le risque', template: 'FLOW', nodes: [
      { id: 'one', label: 'Budget', explanation: 'Fixer la perte maximale.' },
      { id: 'two', label: 'Quantité', explanation: 'Diviser par le risque unitaire.' }
    ] };
  });
  it('renders an accessible SVG and reveals the selected step explanation on click and keyboard', () => {
    fixture.detectChanges();
    const nodes = fixture.nativeElement.querySelectorAll('[role="button"]');
    expect(nodes.length).toBe(2);
    nodes[1].dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Diviser par le risque unitaire.');
    nodes[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Fixer la perte maximale.');
  });
});
