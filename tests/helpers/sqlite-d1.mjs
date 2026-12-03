import {DatabaseSync} from 'node:sqlite';

// Execute production SQL against SQLite, including transactional D1-style batches.
export function sqliteD1(){
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON');
  return {
    exec:sql=>sqlite.exec(sql),close:()=>sqlite.close(),
    prepare(sql){
      let values=[];
      const statement={
        bind(...args){values=args;return statement;},
        async first(){return sqlite.prepare(sql).get(...values)??null;},
        async all(){return {results:sqlite.prepare(sql).all(...values)};},
        async run(){const result=sqlite.prepare(sql).run(...values);return {success:true,meta:{changes:Number(result.changes)}};},
      };
      return statement;
    },
    async batch(statements){
      sqlite.exec('BEGIN');
      try{
        const results=[];
        for(const statement of statements)results.push(await statement.run());
        sqlite.exec('COMMIT');return results;
      }catch(error){sqlite.exec('ROLLBACK');throw error;}
    },
  };
}
