describe('SQL statement parser', () => {
  it('keeps semicolons inside PostgreSQL dollar-quoted functions', async () => {
    const { splitSqlStatements } = await import('../../src/utils/sqlStatements.js');
    const sql = `
      CREATE TABLE example (id UUID);
      CREATE OR REPLACE FUNCTION example_fn() RETURNS VOID
      LANGUAGE plpgsql AS $$
      BEGIN
        INSERT INTO example (id) VALUES (gen_random_uuid());
        PERFORM 1;
      END;
      $$;
      REVOKE ALL ON FUNCTION example_fn() FROM PUBLIC;
    `;

    const statements = splitSqlStatements(sql);
    expect(statements).toHaveLength(3);
    expect(statements[1]).toContain('INSERT INTO example');
    expect(statements[1]).toContain('PERFORM 1;');
    expect(statements[2]).toMatch(/^REVOKE/);
  });

  it('does not split semicolons in strings or comments', async () => {
    const { splitSqlStatements } = await import('../../src/utils/sqlStatements.js');
    const statements = splitSqlStatements("-- keep ; here\nSELECT ';' AS value; /* and ; here */ SELECT 2;\n-- trailing comment only");
    expect(statements).toHaveLength(2);
  });

  it('keeps the Phase 4.5 reward function whole and service-role-only', async () => {
    const { readFileSync } = require('fs');
    const { join } = require('path');
    const { splitSqlStatements } = await import('../../src/utils/sqlStatements.js');
    const migration = readFileSync(join(process.cwd(), '..', 'database', 'consolidated', '017_phase45_quests_and_private_ai_memory.sql'), 'utf8');
    const statements = splitSqlStatements(migration);
    const rewardFunction = statements.find((statement) => statement.includes('FUNCTION award_quest_completion'));
    expect(rewardFunction).toContain("auth.jwt() ->> 'role'");
    expect(statements).toEqual(expect.arrayContaining([
      expect.stringContaining('REVOKE ALL ON FUNCTION award_quest_completion'),
      expect.stringContaining('GRANT EXECUTE ON FUNCTION award_quest_completion'),
    ]));
  });
});
