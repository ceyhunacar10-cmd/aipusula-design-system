/**
 * AIPUSULA DESIGN SYSTEM
 * Module: BaseCommand
 * Version: 1.0.0 (Production)
 * Description: Abstract base class for command pattern implementation.
 */

export class BaseCommand {
    execute() {
        throw new Error('BaseCommand: execute() must be implemented.');
    }

    undo() {
        throw new Error('BaseCommand: undo() must be implemented.');
    }

    redo() {
        throw new Error('BaseCommand: redo() must be implemented.');
    }
}