package com.krizaka.sovkora.conversation.architecture.fixture;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.objectweb.asm.ClassWriter;
import org.objectweb.asm.Opcodes;

/**
 * A class written for a test, with one field of a type that is not on the classpath: what a
 * forbidden import looks like to ArchUnit, without adding the forbidden library to the build.
 */
public final class PlantedClass {

  private PlantedClass() {}

  /**
   * Writes and imports the class.
   *
   * @param directory where the class file goes
   * @param name the full name of the planted class
   * @param dependency the full name of the type it depends on
   */
  public static JavaClasses dependingOn(Path directory, String name, String dependency)
      throws IOException {
    ClassWriter writer = new ClassWriter(0);
    writer.visit(
        Opcodes.V21,
        Opcodes.ACC_FINAL | Opcodes.ACC_SUPER,
        name.replace('.', '/'),
        null,
        "java/lang/Object",
        null);
    writer
        .visitField(
            Opcodes.ACC_PRIVATE, "planted", "L" + dependency.replace('.', '/') + ";", null, null)
        .visitEnd();
    writer.visitEnd();
    Path file = directory.resolve(name.replace('.', '/') + ".class");
    Files.createDirectories(file.getParent());
    Files.write(file, writer.toByteArray());
    return new ClassFileImporter().importPath(directory);
  }
}
